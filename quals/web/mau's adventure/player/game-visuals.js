(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GameVisuals = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function makeScene([minX, minZ], [maxX, maxZ], clearColor, landmarks, tint) {
    return Object.freeze({
      clearColor,
      tint: Object.freeze(tint || [1.0, 1.0, 1.0]),
      camera: { position: [0, 0, 10], fov: 45 },
      bounds: { minX, maxX, minZ, maxZ },
      walkPolygon: [
        { x: minX, z: minZ },
        { x: maxX, z: minZ },
        { x: maxX, z: maxZ },
        { x: minX, z: maxZ }
      ],
      entrances: {
        LEFT: { x: minX + 0.5, z: (minZ + maxZ) / 2 },
        RIGHT: { x: maxX - 0.5, z: (minZ + maxZ) / 2 }
      },
      layers: ['background', 'midground', 'foreground'],
      landmarks: Object.freeze(landmarks || [])
    });
  }

  const ROOM_SCENES = Object.freeze({
    MAU_BEDROOM: makeScene([-4, 1], [4, 3.5], '#15173a', [
      { name: 'mattress', layer: 'midground' },
      { name: 'study-desk', layer: 'midground' },
      { name: 'wardrobe', layer: 'background' },
      { name: 'dispenser', layer: 'foreground' },
      { name: 'kos-door', layer: 'background' }
    ], [1.05, 0.98, 0.90]),
    CAMPUS_HALLWAY: makeScene([-4, 1], [4, 3.5], '#171918', [
      { name: 'tu-window', layer: 'background' },
      { name: 'bulletin-board', layer: 'midground' },
      { name: 'security-turnstile', layer: 'midground' },
      { name: 'flicker-lights', layer: 'foreground' },
      { name: 'locked-lockers', layer: 'background' }
    ], [0.88, 0.95, 0.92]),
    NIGHT_QUAD: makeScene([-4, 1], [4, 3.5], '#101817', [
      { name: 'celestial-bench', layer: 'midground' },
      { name: 'warped-lamppost', layer: 'midground' },
      { name: 'campus-banyan', layer: 'background' },
      { name: 'monument-ruin', layer: 'foreground' },
      { name: 'library-portal', layer: 'background' }
    ], [0.85, 0.82, 1.05]),
    ABSTRACT_LIBRARY: makeScene([-4, 1], [4, 3.5], '#211b16', [
      { name: 'floating-shelves', layer: 'midground' },
      { name: 'upside-down-stairs', layer: 'background' },
      { name: 'catalog-pedestal', layer: 'midground' },
      { name: 'eye-rune', layer: 'foreground' },
      { name: 'void-threshold', layer: 'background' }
    ], [0.95, 0.85, 1.0]),
    COSMIC_VOID: makeScene([-4, 1], [4, 3.5], '#050809', [
      { name: 'ps2-monoliths', layer: 'midground' },
      { name: 'void-altar', layer: 'midground' },
      { name: 'lost-relics', layer: 'foreground' },
      { name: 'cosmic-clock', layer: 'background' },
      { name: 'proctor-domain', layer: 'background' }
    ], [0.65, 0.70, 0.85])
  });

  // Interaction art is authored on the same 320x240 canvas as every room
  // layer. Keeping these bounds in that coordinate space gives sprites and
  // DOM hitboxes one source of truth at every responsive display size.
  function freezeInteractionRects(rectsByRoom) {
    const frozenRooms = new Set();
    for (const rects of Object.values(rectsByRoom)) {
      if (frozenRooms.has(rects)) continue;
      for (const [id, rect] of Object.entries(rects)) {
        rects[id] = Object.freeze(rect.slice());
      }
      Object.freeze(rects);
      frozenRooms.add(rects);
    }
    return Object.freeze(rectsByRoom);
  }

  const interactionRects = {
    PLAYROOM: {
      'hotspot-tv': [38, 82, 52, 70],
      'hotspot-pc': [160, 132, 84, 56],
      'hotspot-laundry': [248, 152, 40, 42],
      'hotspot-door-office': [264, 48, 48, 104]
    },
    OFFICE: {
      'hotspot-ai-boss': [84, 48, 64, 52],
      'hotspot-cursed-locker': [8, 44, 68, 106],
      'hotspot-tu-window': [156, 40, 100, 74],
      'hotspot-office-misery': [250, 136, 56, 50],
      'hotspot-office-play': [0, 68, 26, 88]
    },
    MISERY_TOWN: {
      'hotspot-joe': [65, 112, 70, 68],
      'hotspot-trapezist': [176, 54, 32, 136],
      'hotspot-misery-times': [235, 42, 80, 112],
      'hotspot-misery-office': [8, 128, 56, 56]
    },
    TIMESVILLE: {
      'hotspot-cursed-tome': [132, 112, 56, 74],
      'hotspot-murder-clue': [68, 108, 44, 70],
      'hotspot-times-underworld': [126, 25, 68, 115],
      'hotspot-times-misery': [0, 24, 32, 166]
    },
    UNDERWORLD: {
      'hotspot-ktm-altar': [120, 104, 80, 86],
      'hotspot-underworld-exit': [0, 70, 42, 112]
    }
  };
  interactionRects.MAU_BEDROOM = interactionRects.PLAYROOM;
  interactionRects.CAMPUS_HALLWAY = interactionRects.OFFICE;
  interactionRects.NIGHT_QUAD = interactionRects.MISERY_TOWN;
  interactionRects.ABSTRACT_LIBRARY = interactionRects.TIMESVILLE;
  interactionRects.COSMIC_VOID = interactionRects.UNDERWORLD;
  const INTERACTION_RECTS = freezeInteractionRects(interactionRects);

  const EMBEDDED_INTERACTIONS = new Set([
    'hotspot-pc',
    'hotspot-laundry',
    'hotspot-door-office',
    'hotspot-ai-boss',
    'hotspot-cursed-locker',
    'hotspot-tu-window',
    'hotspot-office-misery',
    'hotspot-misery-times',
    'hotspot-times-underworld',
    'hotspot-times-misery',
    'hotspot-ktm-altar'
  ]);

  function isEmbeddedInteraction(id) {
    return EMBEDDED_INTERACTIONS.has(id);
  }

  function interactionRectToWorld(rect, cameraSpec) {
    const aspect = cameraSpec.aspect;
    const fovRadians = cameraSpec.fov * Math.PI / 180;
    const distance = cameraSpec.cameraZ - cameraSpec.meshZ;
    const frustumHeight = 2 * Math.tan(fovRadians / 2) * distance;
    const frustumWidth = frustumHeight * aspect;
    const centerX = rect[0] + rect[2] / 2;
    const centerY = rect[1] + rect[3] / 2;

    return {
      x: (centerX / 320 - 0.5) * frustumWidth,
      y: (0.5 - centerY / 240) * frustumHeight,
      width: rect[2] / 320 * frustumWidth,
      height: rect[3] / 240 * frustumHeight
    };
  }

  function normalizedBoundsToViewport(bounds, viewportWidth, viewportHeight) {
    const left = Math.max(0, Math.min(viewportWidth, bounds.minX * viewportWidth));
    const top = Math.max(0, Math.min(viewportHeight, bounds.minY * viewportHeight));
    const right = Math.max(0, Math.min(viewportWidth, bounds.maxX * viewportWidth));
    const bottom = Math.max(0, Math.min(viewportHeight, bounds.maxY * viewportHeight));

    return {
      left,
      top,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top)
    };
  }

  function validateRoomScene(scene) {
    if (!scene || typeof scene !== 'object') return false;
    if (!scene.camera || !Array.isArray(scene.camera.position)) return false;
    if (!Array.isArray(scene.walkPolygon) || scene.walkPolygon.length < 3) return false;
    if (!Array.isArray(scene.layers) || scene.layers.length === 0) return false;
    return true;
  }

  function pointInPolygon(point, polygon) {
    if (!point || !polygon || polygon.length < 3) return false;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, zi = polygon[i].z;
      const xj = polygon[j].x, zj = polygon[j].z;
      const intersect = ((zi > point.z) !== (zj > point.z)) &&
        (point.x < ((xj - xi) * (point.z - zi)) / (zj - zi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function projectPointToSegment(px, pz, ax, az, bx, bz) {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq === 0) return { x: ax, z: az };
    let t = ((px - ax) * abx + (pz - az) * abz) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return {
      x: ax + t * abx,
      z: az + t * abz
    };
  }

  function resolveRoomId(roomId) {
    if (roomId === 'PLAYROOM') return 'MAU_BEDROOM';
    if (roomId === 'OFFICE') return 'CAMPUS_HALLWAY';
    if (roomId === 'MISERY_TOWN') return 'NIGHT_QUAD';
    if (roomId === 'TIMESVILLE') return 'ABSTRACT_LIBRARY';
    if (roomId === 'UNDERWORLD') return 'COSMIC_VOID';
    return roomId;
  }

  function constrainToWalkArea(roomId, point) {
    const scene = ROOM_SCENES[resolveRoomId(roomId)];
    if (!scene || !point) return point;
    const poly = scene.walkPolygon;

    if (pointInPolygon(point, poly)) {
      return { x: point.x, z: point.z };
    }

    let closest = null;
    let minDistanceSq = Infinity;

    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const projected = projectPointToSegment(
        point.x, point.z,
        poly[j].x, poly[j].z,
        poly[i].x, poly[i].z
      );
      const dx = point.x - projected.x;
      const dz = point.z - projected.z;
      const distSq = dx * dx + dz * dz;

      if (distSq < minDistanceSq) {
        minDistanceSq = distSq;
        closest = projected;
      }
    }

    return closest || { x: point.x, z: point.z };
  }

  function screenToWalkPoint(roomId, normalizedX, normalizedY) {
    const scene = ROOM_SCENES[resolveRoomId(roomId)];
    if (!scene) return null;
    const bounds = scene.bounds;
    const rawX = bounds.minX + normalizedX * (bounds.maxX - bounds.minX);
    const rawZ = bounds.minZ + normalizedY * (bounds.maxZ - bounds.minZ);
    return constrainToWalkArea(roomId, { x: rawX, z: rawZ });
  }

  // Pixel drawing helpers
  function drawPixelRect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }

  function drawDitherPattern(ctx, x, y, w, h, color1, color2) {
    drawPixelRect(ctx, x, y, w, h, color1);
    ctx.fillStyle = color2;
    for (let py = Math.floor(y); py < y + h; py += 2) {
      for (let px = Math.floor(x); px < x + w; px += 2) {
        ctx.fillRect(px, py, 1, 1);
        ctx.fillRect(px + 1, py + 1, 1, 1);
      }
    }
  }

  // --- MAU'S BEDROOM (ZONE 1) LAYERS ---
  function drawMauBedroomLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Plastered boarding room wall (cream / soft mint gradient)
      drawPixelRect(ctx, 0, 0, 320, 50, '#dcd7c4');
      drawPixelRect(ctx, 0, 50, 320, 50, '#e5e1cf');
      drawPixelRect(ctx, 0, 100, 320, 52, '#eee9d8');

      // Wall seam / plaster cracks
      ctx.fillStyle = '#cbc5b0';
      ctx.fillRect(80, 20, 1, 30);
      ctx.fillRect(210, 30, 1, 40);

      // Baseboard trim
      drawPixelRect(ctx, 0, 148, 320, 4, '#4a3020');
      drawPixelRect(ctx, 0, 152, 320, 4, '#2d1c12');

      // 2. Tiled dorm floor (warm ceramic tiles with dark grout)
      const tileColors = ['#45382e', '#3f3228', '#4b3c32', '#3a2d24'];
      for (let y = 156, r = 0; y < 240; y += 21, r++) {
        drawPixelRect(ctx, 0, y, 320, 20, tileColors[r % tileColors.length]);
        drawPixelRect(ctx, 0, y + 20, 320, 1, '#201610');
      }
      for (let x = 0; x < 320; x += 32) {
        ctx.fillStyle = '#201610';
        ctx.fillRect(x, 156, 1, 84);
      }

      // Landmark: wardrobe (plywood/laminate tall wardrobe on left)
      drawPixelRect(ctx, 8, 32, 54, 120, '#5a3d28');
      drawPixelRect(ctx, 10, 34, 50, 116, '#734d31');
      drawPixelRect(ctx, 36, 34, 1, 116, '#3a2416');
      drawPixelRect(ctx, 33, 86, 2, 8, '#d4af37');
      drawPixelRect(ctx, 38, 86, 2, 8, '#d4af37');
      drawPixelRect(ctx, 14, 55, 14, 10, '#ec4899');
      drawPixelRect(ctx, 16, 57, 10, 6, '#fef08a');

      // Window with rainy morning sky
      drawPixelRect(ctx, 138, 22, 52, 40, '#2e2620');
      drawPixelRect(ctx, 140, 24, 48, 36, '#334155');
      drawPixelRect(ctx, 163, 24, 2, 36, '#2e2620');
      drawPixelRect(ctx, 140, 41, 48, 2, '#2e2620');
      ctx.fillStyle = '#64748b';
      ctx.fillRect(144, 26, 1, 4);
      ctx.fillRect(152, 34, 1, 5);
      ctx.fillRect(170, 28, 1, 4);
      ctx.fillRect(180, 36, 1, 5);

      // Wall Academic Calendar with circled exam date
      drawPixelRect(ctx, 202, 36, 26, 30, '#ffffff');
      drawPixelRect(ctx, 202, 36, 26, 6, '#ef4444');
      ctx.fillStyle = '#94a3b8';
      for (let cy = 46; cy < 62; cy += 4) {
        for (let cx = 205; cx < 225; cx += 4) {
          ctx.fillRect(cx, cy, 2, 2);
        }
      }
      drawPixelRect(ctx, 213, 53, 6, 6, '#dc2626');
      drawPixelRect(ctx, 214, 54, 4, 4, '#ffffff');

      // Landmark: kos-door (boarding room exit door on the right)
      drawPixelRect(ctx, 264, 48, 48, 104, '#382214');
      drawPixelRect(ctx, 268, 52, 40, 100, '#5a3d24');
      drawPixelRect(ctx, 272, 56, 32, 40, '#4a301a');
      drawPixelRect(ctx, 272, 102, 32, 44, '#4a301a');
      drawPixelRect(ctx, 282, 64, 12, 6, '#d4af37');
      drawPixelRect(ctx, 284, 66, 8, 2, '#1e140a');
      drawPixelRect(ctx, 270, 96, 4, 8, '#e2e8f0');
      drawPixelRect(ctx, 270, 108, 5, 4, '#d4af37');
    } else if (layerName === 'midground') {
      // Landmark: mattress (floor foam mattress with crumpled sheets & guling)
      drawPixelRect(ctx, 36, 158, 114, 44, '#1e293b');
      drawPixelRect(ctx, 38, 154, 110, 42, '#2563eb');
      drawPixelRect(ctx, 42, 156, 102, 38, '#3b82f6');
      drawPixelRect(ctx, 44, 160, 40, 30, '#1d4ed8');
      drawPixelRect(ctx, 40, 150, 26, 14, '#f8fafc');
      drawPixelRect(ctx, 42, 152, 22, 10, '#e2e8f0');
      drawPixelRect(ctx, 70, 162, 55, 12, '#ffffff');
      drawPixelRect(ctx, 72, 164, 51, 8, '#e2e8f0');
      drawPixelRect(ctx, 70, 165, 3, 6, '#60a5fa');
      drawPixelRect(ctx, 122, 165, 3, 6, '#60a5fa');

      // Landmark: study-desk (low wooden table with laptop & Indomie)
      drawPixelRect(ctx, 162, 148, 80, 38, '#78350f');
      drawPixelRect(ctx, 160, 152, 84, 6, '#92400e');
      drawPixelRect(ctx, 164, 158, 6, 28, '#451a03');
      drawPixelRect(ctx, 234, 158, 6, 28, '#451a03');

      // Open Laptop
      drawPixelRect(ctx, 172, 134, 28, 18, '#1e293b');
      drawPixelRect(ctx, 174, 136, 24, 14, '#38bdf8');
      drawPixelRect(ctx, 178, 140, 16, 2, '#ef4444');
      drawPixelRect(ctx, 170, 150, 32, 4, '#64748b');

      // Cup of instant noodles (Indomie)
      drawPixelRect(ctx, 210, 142, 10, 12, '#ef4444');
      drawPixelRect(ctx, 210, 146, 10, 4, '#ffffff');
      drawPixelRect(ctx, 214, 138, 2, 6, '#fef08a');

      // Study papers
      drawPixelRect(ctx, 224, 148, 14, 6, '#10b981');
      drawPixelRect(ctx, 226, 147, 10, 2, '#ffffff');

      // Laundry Basket (with clothes and key)
      drawPixelRect(ctx, 252, 160, 34, 32, '#0284c7');
      drawPixelRect(ctx, 254, 162, 30, 28, '#0369a1');
      drawPixelRect(ctx, 250, 154, 18, 10, '#f43f5e');
      drawPixelRect(ctx, 262, 156, 18, 12, '#fef08a');
      drawPixelRect(ctx, 266, 160, 4, 4, '#d4af37');
    } else if (layerName === 'foreground') {
      // Landmark: dispenser (classic 19L blue gallon water dispenser)
      drawPixelRect(ctx, 4, 140, 30, 36, '#0284c7');
      drawPixelRect(ctx, 6, 136, 26, 40, '#38bdf8');
      drawPixelRect(ctx, 10, 132, 18, 6, '#0284c7');
      drawPixelRect(ctx, 14, 128, 10, 5, '#ffffff');
      drawPixelRect(ctx, 12, 146, 14, 18, '#bae6fd');

      drawPixelRect(ctx, 2, 174, 34, 64, '#f1f5f9');
      drawPixelRect(ctx, 4, 176, 30, 60, '#e2e8f0');
      drawPixelRect(ctx, 8, 188, 22, 22, '#cbd5e1');
      drawPixelRect(ctx, 12, 192, 4, 6, '#ef4444');
      drawPixelRect(ctx, 22, 192, 4, 6, '#3b82f6');
      drawPixelRect(ctx, 8, 206, 22, 3, '#94a3b8');
    }
  }

  // --- PLAYROOM LAYERS ---
  function drawPlayroomLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Cobalt wall with banded gradient
      drawPixelRect(ctx, 0, 0, 320, 60, '#0f1230');
      drawPixelRect(ctx, 0, 60, 320, 50, '#151a44');
      drawPixelRect(ctx, 0, 110, 320, 42, '#1b2258');

      // Subtle wallpaper vertical seam lines
      ctx.fillStyle = '#212968';
      for (let x = 16; x < 320; x += 32) {
        ctx.fillRect(x, 0, 1, 152);
      }

      // Baseboard trim
      drawPixelRect(ctx, 0, 148, 320, 4, '#382214');
      drawPixelRect(ctx, 0, 152, 320, 4, '#1f130b');

      // 2. Warm timber floorboards
      const floorColors = ['#4a3020', '#41291b', '#392316', '#311d12'];
      for (let y = 156, c = 0; y < 240; y += 21, c++) {
        drawPixelRect(ctx, 0, y, 320, 20, floorColors[c % floorColors.length]);
        drawPixelRect(ctx, 0, y + 20, 320, 1, '#20120a'); // seam
      }

      // Landmark: drawings (children's crayon sketches in wood frames)
      // Frame 1: House & sun
      drawPixelRect(ctx, 36, 42, 34, 30, '#5a3d24'); // frame
      drawPixelRect(ctx, 38, 44, 30, 26, '#e8e2cf'); // paper
      drawPixelRect(ctx, 44, 56, 14, 10, '#c72b31'); // house body
      drawPixelRect(ctx, 42, 53, 18, 3, '#731e21'); // roof
      drawPixelRect(ctx, 49, 60, 4, 6, '#281c12'); // door
      drawPixelRect(ctx, 60, 46, 5, 5, '#e5b832'); // crayon sun

      // Frame 2: Stick figure
      drawPixelRect(ctx, 78, 48, 26, 26, '#5a3d24');
      drawPixelRect(ctx, 80, 50, 22, 22, '#e8e2cf');
      drawPixelRect(ctx, 88, 54, 4, 4, '#182342'); // head
      drawPixelRect(ctx, 89, 58, 2, 7, '#182342'); // spine
      drawPixelRect(ctx, 86, 60, 8, 1, '#182342'); // arms
      drawPixelRect(ctx, 87, 65, 3, 4, '#182342'); // legs

      // Landmark: clock (round wall clock with ticking hands)
      drawPixelRect(ctx, 148, 28, 24, 24, '#241a12'); // outer bezel
      drawPixelRect(ctx, 150, 30, 20, 20, '#ddd9cb'); // white dial face
      drawPixelRect(ctx, 158, 32, 4, 1, '#182342');  // 12 marker
      drawPixelRect(ctx, 158, 47, 4, 1, '#182342');  // 6 marker
      drawPixelRect(ctx, 152, 39, 1, 3, '#182342');  // 9 marker
      drawPixelRect(ctx, 167, 39, 1, 3, '#182342');  // 3 marker
      drawPixelRect(ctx, 159, 39, 2, 2, '#c72b31');  // center pin
      drawPixelRect(ctx, 159, 35, 2, 5, '#182342');  // hour hand
      drawPixelRect(ctx, 160, 39, 6, 2, '#c72b31');  // minute hand

      // Landmark: office-door (dark timber doorway on the right)
      drawPixelRect(ctx, 274, 66, 38, 92, '#382214'); // doorframe
      drawPixelRect(ctx, 277, 69, 32, 88, '#080a14'); // dark door opening
      drawPixelRect(ctx, 280, 72, 26, 85, '#18120e'); // wooden recessed door
      drawPixelRect(ctx, 282, 114, 3, 6, '#b7aa56');  // brass door handle
    } else if (layerName === 'midground') {
      // Landmark: rug (oversized crimson woven rug with fringe and border)
      drawPixelRect(ctx, 52, 166, 172, 60, '#731a1e'); // rug edge
      drawPixelRect(ctx, 56, 168, 164, 56, '#c72b31'); // rug body
      drawPixelRect(ctx, 62, 172, 152, 48, '#a02328'); // inner field
      drawDitherPattern(ctx, 66, 175, 144, 42, '#a02328', '#b8292f');
      // Rug fringe
      for (let fx = 52; fx < 224; fx += 3) {
        drawPixelRect(ctx, fx, 165, 2, 1, '#ddd9cb');
        drawPixelRect(ctx, fx, 226, 2, 1, '#ddd9cb');
      }

      // Landmark: computer-desk (battered wooden workstation with beige CRT)
      // Timber desk
      drawPixelRect(ctx, 214, 138, 54, 8, '#543620');
      drawPixelRect(ctx, 216, 146, 6, 42, '#3c2414');
      drawPixelRect(ctx, 260, 146, 6, 42, '#3c2414');
      // Beige CRT monitor housing
      drawPixelRect(ctx, 224, 106, 32, 28, '#b8b29e');
      drawPixelRect(ctx, 226, 108, 28, 24, '#9e9782');
      drawPixelRect(ctx, 228, 110, 24, 18, '#141d18'); // CRT screen
      // Phosphor green text lines on screen
      drawPixelRect(ctx, 230, 113, 14, 2, '#48db73');
      drawPixelRect(ctx, 230, 117, 18, 2, '#48db73');
      drawPixelRect(ctx, 230, 121, 8, 2, '#48db73');
      // Keyboard
      drawPixelRect(ctx, 224, 136, 26, 5, '#c9c3b2');
      drawPixelRect(ctx, 225, 137, 24, 3, '#878170');
      // Beige computer tower on floor
      drawPixelRect(ctx, 204, 148, 12, 34, '#aba491');
      drawPixelRect(ctx, 206, 154, 8, 2, '#202020'); // floppy slot
      drawPixelRect(ctx, 206, 160, 8, 3, '#404040'); // CD drive
      drawPixelRect(ctx, 212, 172, 2, 2, '#48db73'); // power LED
    } else if (layerName === 'foreground') {
      // Foreground silhouettes: low furniture / toy chest silhouette in lower-left
      drawPixelRect(ctx, 0, 204, 38, 36, '#080a14');
      drawPixelRect(ctx, 2, 198, 32, 6, '#0c0e1a');
      // Corner shadows
      drawPixelRect(ctx, 304, 210, 16, 30, '#06070d');
    }
  }

  // --- CAMPUS ADMINISTRATION HALLWAY (ZONE 2) LAYERS ---
  function drawCampusHallwayLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Institutional pale greenish-grey cinderblock wall
      drawPixelRect(ctx, 0, 0, 320, 50, '#94a397');
      drawPixelRect(ctx, 0, 50, 320, 50, '#a3b2a6');
      drawPixelRect(ctx, 0, 100, 320, 50, '#b2c1b5');

      // Cinderblock mortar seams
      ctx.fillStyle = '#7a8a7d';
      for (let y = 16; y < 150; y += 16) {
        ctx.fillRect(0, y, 320, 1);
      }
      for (let y = 0; y < 150; y += 32) {
        for (let x = 0; x < 320; x += 48) {
          ctx.fillRect(x, y, 1, 16);
          ctx.fillRect(x + 24, y + 16, 1, 16);
        }
      }

      // Baseboard trim
      drawPixelRect(ctx, 0, 148, 320, 4, '#334155');
      drawPixelRect(ctx, 0, 152, 320, 4, '#1e293b');

      // 2. Cold linoleum floor with fluorescent reflections
      const floorColors = ['#334155', '#293548', '#1e293b', '#17202e'];
      for (let y = 156, r = 0; y < 240; y += 21, r++) {
        drawPixelRect(ctx, 0, y, 320, 20, floorColors[r % floorColors.length]);
        drawPixelRect(ctx, 0, y + 20, 320, 1, '#0f172a');
      }

      // Landmark: locked-lockers (row of steel institutional student lockers)
      drawPixelRect(ctx, 8, 44, 68, 106, '#334155');
      drawPixelRect(ctx, 10, 46, 64, 102, '#475569');
      for (let lx = 12; lx < 70; lx += 22) {
        drawPixelRect(ctx, lx, 48, 20, 98, '#3b4b5e');
        drawPixelRect(ctx, lx + 2, 54, 16, 8, '#1e293b');
        drawPixelRect(ctx, lx + 2, 70, 6, 4, '#cbd5e1');
        drawPixelRect(ctx, lx + 16, 94, 2, 8, '#94a3b8');
      }
      // Cursed Locker 404 with ominous red aura
      drawPixelRect(ctx, 56, 48, 20, 98, '#2a1b24');
      drawPixelRect(ctx, 58, 54, 16, 8, '#7f1d1d');
      drawPixelRect(ctx, 60, 70, 10, 4, '#ef4444');
      drawPixelRect(ctx, 64, 88, 4, 12, '#991b1b');

      // Landmark: tu-window (Barred Administrative TU Service Window)
      drawPixelRect(ctx, 160, 40, 92, 70, '#1e293b');
      drawPixelRect(ctx, 164, 44, 84, 62, '#0f172a');
      drawPixelRect(ctx, 166, 46, 80, 58, '#475569');
      for (let bx = 172; bx < 245; bx += 10) {
        drawPixelRect(ctx, bx, 44, 2, 62, '#1e293b');
      }
      drawPixelRect(ctx, 156, 106, 100, 6, '#94a3b8');
      drawPixelRect(ctx, 156, 112, 100, 2, '#475569');
      drawPixelRect(ctx, 185, 66, 42, 22, '#fef08a');
      drawPixelRect(ctx, 187, 68, 38, 5, '#dc2626');
      drawPixelRect(ctx, 189, 75, 34, 2, '#1e293b');
      drawPixelRect(ctx, 189, 80, 28, 2, '#1e293b');
    } else if (layerName === 'midground') {
      // Landmark: bulletin-board (chaotic university announcement cork board)
      drawPixelRect(ctx, 84, 48, 64, 52, '#78350f');
      drawPixelRect(ctx, 86, 50, 60, 48, '#b45309');
      drawPixelRect(ctx, 90, 54, 18, 24, '#ffffff');
      drawPixelRect(ctx, 92, 56, 14, 3, '#ef4444');
      drawPixelRect(ctx, 104, 62, 20, 22, '#fef08a');
      drawPixelRect(ctx, 120, 56, 22, 28, '#bae6fd');
      drawPixelRect(ctx, 94, 76, 24, 18, '#ffffff');
      drawPixelRect(ctx, 96, 78, 20, 3, '#dc2626');
      drawPixelRect(ctx, 104, 83, 4, 8, '#dc2626');

      // Landmark: security-turnstile (electronic RFID campus gate)
      drawPixelRect(ctx, 260, 136, 44, 48, '#334155');
      drawPixelRect(ctx, 262, 138, 40, 44, '#64748b');
      drawPixelRect(ctx, 274, 142, 16, 10, '#0f172a');
      drawPixelRect(ctx, 276, 144, 12, 6, '#ef4444');
      drawPixelRect(ctx, 250, 150, 14, 4, '#cbd5e1');
      drawPixelRect(ctx, 260, 158, 4, 14, '#94a3b8');
      drawPixelRect(ctx, 254, 144, 10, 4, '#94a3b8');
    } else if (layerName === 'foreground') {
      // Landmark: flicker-lights (flickering industrial fluorescent fixture)
      drawPixelRect(ctx, 100, 0, 3, 14, '#1e293b');
      drawPixelRect(ctx, 220, 0, 3, 14, '#1e293b');
      drawPixelRect(ctx, 70, 14, 180, 10, '#334155');
      drawPixelRect(ctx, 74, 20, 172, 4, '#e2e8f0');
      drawPixelRect(ctx, 78, 21, 164, 2, '#ffffff');
      drawPixelRect(ctx, 78, 24, 164, 1, '#f8fafc');
    }
  }

  // --- OFFICE LAYERS ---
  function drawOfficeLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Institutional dead teal / nicotine wall
      drawPixelRect(ctx, 0, 0, 320, 50, '#161c1a');
      drawPixelRect(ctx, 0, 50, 320, 55, '#1e2624');
      drawPixelRect(ctx, 0, 105, 320, 48, '#26302d');

      // Grimy baseboard and water damage marks
      drawPixelRect(ctx, 0, 150, 320, 4, '#121715');
      drawPixelRect(ctx, 0, 154, 320, 2, '#0a0d0c');

      // Grimy linoleum floor with dark tiled grid
      const tileColors = ['#1a211f', '#151b19', '#121615', '#0f1312'];
      for (let y = 156, c = 0; y < 240; y += 21, c++) {
        drawPixelRect(ctx, 0, y, 320, 20, tileColors[c % tileColors.length]);
        drawPixelRect(ctx, 0, y + 20, 320, 1, '#090c0b');
      }

      // Landmark: filing-cabinets (bank of drab olive/teal filing cabinets on left)
      drawPixelRect(ctx, 24, 68, 54, 84, '#242e2b'); // cabinet block
      drawPixelRect(ctx, 26, 70, 50, 80, '#2e3b37');
      // Drawers and handles
      for (let dy = 72; dy < 145; dy += 19) {
        drawPixelRect(ctx, 28, dy, 46, 17, '#384742');
        drawPixelRect(ctx, 47, dy + 7, 8, 3, '#8ea39c'); // chrome handle
        drawPixelRect(ctx, 32, dy + 7, 10, 4, '#ddd9cb'); // paper label
      }

      // Landmark: black-stairwell (central gaping stairwell into darkness)
      drawPixelRect(ctx, 122, 60, 76, 92, '#121615'); // arch frame
      drawPixelRect(ctx, 125, 63, 70, 89, '#030404'); // pitch-black void
      // Descending stairs into darkness
      for (let sy = 88, sw = 64, sx = 128; sy < 152; sy += 9, sw -= 4, sx += 2) {
        drawPixelRect(ctx, sx, sy, sw, 3, '#1c2421');
        drawPixelRect(ctx, sx, sy + 3, sw, 6, '#080b0a');
      }
      // Iron handrail
      drawPixelRect(ctx, 126, 75, 2, 75, '#3a4441');
      drawPixelRect(ctx, 192, 75, 2, 75, '#3a4441');

      // Left door to Playroom
      drawPixelRect(ctx, 0, 72, 14, 80, '#1c1510');
      drawPixelRect(ctx, 10, 110, 3, 6, '#b7aa56');

      // Right door to Misery Town
      drawPixelRect(ctx, 306, 72, 14, 80, '#1a221f');
      drawPixelRect(ctx, 307, 110, 3, 6, '#8ea39c');
    } else if (layerName === 'midground') {
      // Landmark: reception-desk (drab institutional reception desk)
      drawPixelRect(ctx, 98, 134, 124, 46, '#18201e'); // shadow/legs
      drawPixelRect(ctx, 94, 130, 132, 12, '#35433f'); // countertop
      drawPixelRect(ctx, 96, 142, 128, 36, '#283330'); // front laminate panel
      drawPixelRect(ctx, 96, 142, 128, 2, '#485a55');  // highlight line

      // Papers & folder on desk
      drawPixelRect(ctx, 106, 127, 16, 4, '#ddd9cb');
      drawPixelRect(ctx, 198, 126, 18, 5, '#99845c'); // manila folder

      // Landmark: ai-terminal (the Strange AI terminal glowing behind/on desk)
      drawPixelRect(ctx, 138, 92, 44, 38, '#1e2422'); // terminal housing
      drawPixelRect(ctx, 140, 94, 40, 34, '#151918');
      drawPixelRect(ctx, 142, 96, 36, 28, '#06130e'); // dark phosphor screen
      // Strange AI's sinister digital face glowing on CRT
      drawPixelRect(ctx, 147, 103, 7, 5, '#48db73'); // left eye
      drawPixelRect(ctx, 166, 103, 7, 5, '#48db73'); // right eye
      drawPixelRect(ctx, 153, 114, 14, 3, '#c72b31'); // malicious red mouth line
      drawPixelRect(ctx, 155, 117, 10, 2, '#c72b31');
      // Terminal blinking status LEDs
      drawPixelRect(ctx, 144, 126, 2, 2, '#c72b31');
      drawPixelRect(ctx, 148, 126, 2, 2, '#e5dc88');
      drawPixelRect(ctx, 152, 126, 2, 2, '#48db73');
    } else if (layerName === 'foreground') {
      // Landmark: sickly-lamp (rusted industrial lamp in foreground right)
      // Base & pole
      drawPixelRect(ctx, 276, 195, 20, 6, '#181f1d');
      drawPixelRect(ctx, 284, 110, 4, 88, '#242e2b');
      // Angled lampshade casting sickly amber light
      drawPixelRect(ctx, 268, 96, 28, 16, '#3a4441');
      drawPixelRect(ctx, 264, 110, 32, 6, '#b7aa56'); // glowing bulb lip

      // Sickly yellow light cone dithered onto floor
      drawDitherPattern(ctx, 240, 160, 68, 60, '#00000000', '#b7aa5622');

      // Foreground room silhouettes
      drawPixelRect(ctx, 0, 210, 28, 30, '#070a09');
      drawPixelRect(ctx, 298, 204, 22, 36, '#070a09');
    }
  }

  // --- NIGHT CAMPUS QUAD (ZONE 3) LAYERS ---
  function drawNightQuadLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Midnight cosmic sky with purple nebular gradients
      drawPixelRect(ctx, 0, 0, 320, 40, '#0a0718');
      drawPixelRect(ctx, 0, 40, 320, 45, '#140e2e');
      drawPixelRect(ctx, 0, 85, 320, 45, '#221646');
      drawPixelRect(ctx, 0, 130, 320, 24, '#311d5e');

      // Twinkling violet stars
      const starCoords = [[30, 15], [75, 28], [115, 12], [145, 35], [190, 18], [225, 30], [270, 14], [295, 25], [160, 50], [210, 65]];
      for (const [sx, sy] of starCoords) {
        ctx.fillStyle = '#f3e8ff';
        ctx.fillRect(sx, sy, 2, 2);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(sx - 1, sy, 1, 2);
        ctx.fillRect(sx + 2, sy, 1, 2);
      }

      // Distant faculty tower silhouettes against cosmic sky
      drawPixelRect(ctx, 110, 65, 35, 85, '#0e0920');
      drawPixelRect(ctx, 115, 52, 25, 13, '#0e0920');
      drawPixelRect(ctx, 125, 42, 5, 10, '#0e0920');
      drawPixelRect(ctx, 165, 80, 40, 70, '#0e0920');

      // Weathered flagstone courtyard paving
      const stoneColors = ['#1e1830', '#181328', '#251e3c', '#151024'];
      for (let y = 152, r = 0; y < 240; y += 22, r++) {
        drawPixelRect(ctx, 0, y, 320, 21, stoneColors[r % stoneColors.length]);
        drawPixelRect(ctx, 0, y + 21, 320, 1, '#090612');
      }
      for (let x = 0; x < 320; x += 36) {
        ctx.fillStyle = '#090612';
        ctx.fillRect(x, 152, 1, 88);
      }

      // Landmark: campus-banyan (Ancient sprawling banyan tree with aerial roots)
      drawPixelRect(ctx, 4, 18, 96, 45, '#170f28');
      drawPixelRect(ctx, 0, 32, 108, 48, '#1b1230');
      drawPixelRect(ctx, 18, 55, 32, 98, '#241838');
      drawPixelRect(ctx, 24, 75, 22, 78, '#1b122c');
      const rootsX = [8, 14, 28, 48, 56, 68, 78, 88];
      for (const rx of rootsX) {
        drawPixelRect(ctx, rx, 48, 2, 85, '#2e1f46');
        drawPixelRect(ctx, rx, 100, 1, 40, '#1c132e');
      }
      // Yellow hazard warning tape draped across banyan roots
      drawPixelRect(ctx, 12, 105, 58, 4, '#eab308');
      drawPixelRect(ctx, 14, 105, 8, 4, '#000000');
      drawPixelRect(ctx, 28, 105, 8, 4, '#000000');
      drawPixelRect(ctx, 42, 105, 8, 4, '#000000');
      drawPixelRect(ctx, 56, 105, 8, 4, '#000000');

      // Landmark: library-portal (Gothic/Brutalist stone archway leading into library)
      drawPixelRect(ctx, 235, 42, 80, 112, '#201633');
      drawPixelRect(ctx, 240, 48, 70, 106, '#130d22');
      drawPixelRect(ctx, 246, 56, 60, 98, '#0b0716');
      drawPixelRect(ctx, 275, 56, 3, 98, '#a855f7');
      drawPixelRect(ctx, 276, 60, 1, 90, '#f3e8ff');
      drawPixelRect(ctx, 260, 95, 4, 8, '#d4af37');
      drawPixelRect(ctx, 290, 95, 4, 8, '#d4af37');
    } else if (layerName === 'midground') {
      // Landmark: celestial-bench (Wrought-iron garden bench for Joe with floating clouds)
      drawPixelRect(ctx, 80, 122, 22, 10, '#38bdf8');
      drawPixelRect(ctx, 82, 120, 18, 14, '#e0f2fe');
      drawPixelRect(ctx, 104, 126, 16, 8, '#38bdf8');
      drawPixelRect(ctx, 106, 124, 12, 11, '#bae6fd');

      drawPixelRect(ctx, 65, 154, 70, 8, '#78350f');
      drawPixelRect(ctx, 65, 164, 70, 8, '#92400e');
      drawPixelRect(ctx, 68, 150, 4, 28, '#334155');
      drawPixelRect(ctx, 131, 150, 4, 28, '#334155');
      drawPixelRect(ctx, 98, 164, 4, 14, '#1e293b');

      // Landmark: warped-lamppost (Ornate Victorian brass lamppost with double shadows)
      drawPixelRect(ctx, 184, 182, 12, 6, '#1e162d');
      drawPixelRect(ctx, 188, 72, 4, 112, '#b45309');
      drawPixelRect(ctx, 182, 60, 16, 14, '#d97706');
      drawPixelRect(ctx, 184, 62, 12, 10, '#fef08a');
      drawPixelRect(ctx, 180, 56, 20, 5, '#78350f');
      drawPixelRect(ctx, 196, 184, 28, 4, '#090514');
      drawPixelRect(ctx, 160, 186, 24, 4, '#090514');
    } else if (layerName === 'foreground') {
      // Landmark: monument-ruin (University founder statue base framing right)
      drawPixelRect(ctx, 276, 110, 44, 130, '#100a1c');
      drawPixelRect(ctx, 280, 114, 36, 124, '#170f28');
      drawPixelRect(ctx, 288, 150, 20, 12, '#2e1f46');
      drawPixelRect(ctx, 294, 153, 8, 6, '#c084fc');
      drawPixelRect(ctx, 0, 198, 48, 42, '#0c0716');
      drawPixelRect(ctx, 0, 194, 52, 6, '#180f2c');
    }
  }

  // --- MISERY TOWN LAYERS ---
  function drawMiseryTownLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Bruised blue stormy sky with fog bands
      drawPixelRect(ctx, 0, 0, 320, 35, '#0f1322');
      drawPixelRect(ctx, 0, 35, 320, 40, '#192035');
      drawPixelRect(ctx, 0, 75, 320, 45, '#242e48');
      drawPixelRect(ctx, 0, 120, 320, 32, '#2f3b5c');

      // Landmark: forest (layered pine silhouettes against sky)
      // Distant tree layer
      ctx.fillStyle = '#1c2438';
      for (let tx = 0; tx < 320; tx += 12) {
        const th = 20 + ((tx * 7) % 25);
        ctx.beginPath();
        ctx.moveTo(tx, 135);
        ctx.lineTo(tx + 6, 135 - th);
        ctx.lineTo(tx + 12, 135);
        ctx.fill();
      }
      // Mid-distance tree layer
      ctx.fillStyle = '#141a28';
      for (let tx = 4; tx < 320; tx += 18) {
        const th = 30 + ((tx * 11) % 30);
        ctx.beginPath();
        ctx.moveTo(tx, 148);
        ctx.lineTo(tx + 9, 148 - th);
        ctx.lineTo(tx + 18, 148);
        ctx.fill();
      }

      // Muddy ground bank
      drawPixelRect(ctx, 0, 148, 320, 92, '#141b16');

      // Landmark: leaning-shack (weathered rotted shack on left)
      // Main leaning body
      drawPixelRect(ctx, 22, 84, 52, 68, '#2a221b');
      drawPixelRect(ctx, 25, 86, 46, 64, '#382d24');
      // Planks
      for (let py = 88; py < 148; py += 8) {
        drawPixelRect(ctx, 24, py, 48, 1, '#1b1510');
      }
      // Leaning rusted tin roof
      drawPixelRect(ctx, 16, 74, 64, 12, '#66361e');
      drawPixelRect(ctx, 18, 76, 60, 4, '#8a4b2b'); // rust highlight
      // Broken dark window
      drawPixelRect(ctx, 36, 96, 16, 18, '#0b0d12');
      drawPixelRect(ctx, 42, 98, 4, 4, '#b7aa56'); // eerie dull glow inside
      // Doorway
      drawPixelRect(ctx, 54, 112, 14, 38, '#0d0b09');

      // Distant ravine / stagnant dark water in center
      drawPixelRect(ctx, 110, 150, 100, 24, '#0a0f12');
    } else if (layerName === 'midground') {
      // Landmark: rain-path (wet muddy path with reflective puddles)
      drawPixelRect(ctx, 0, 156, 320, 84, '#1b221c');
      // Mud texture bands
      drawPixelRect(ctx, 0, 175, 320, 12, '#242c25');
      drawPixelRect(ctx, 0, 205, 320, 16, '#18201a');

      // Reflective puddles
      drawPixelRect(ctx, 32, 186, 48, 12, '#2b3648');
      drawPixelRect(ctx, 36, 188, 40, 8, '#3d4c64');
      drawPixelRect(ctx, 228, 196, 56, 14, '#2b3648');
      drawPixelRect(ctx, 232, 198, 48, 10, '#3d4c64');

      // Landmark: broken-bridge (rotted wooden bridge spanning ravine at center)
      // Bridge support pilings
      drawPixelRect(ctx, 108, 152, 8, 38, '#261a12');
      drawPixelRect(ctx, 204, 152, 8, 38, '#261a12');
      drawPixelRect(ctx, 156, 156, 8, 32, '#1e140e');

      // Main bridge planks (x: 104-216, y: 144-172)
      drawPixelRect(ctx, 102, 144, 116, 8, '#4d3422');
      drawPixelRect(ctx, 102, 152, 116, 16, '#3a2719');
      // Planks & gaps
      for (let bx = 104; bx < 214; bx += 7) {
        drawPixelRect(ctx, bx, 144, 6, 22, '#5a3d28');
        drawPixelRect(ctx, bx + 6, 144, 1, 22, '#18100a'); // gap
      }
      // Fractured broken section in the middle (the bridge bottleneck)
      drawPixelRect(ctx, 148, 144, 18, 22, '#0c1014'); // broken hole
      drawPixelRect(ctx, 150, 150, 14, 4, '#302014');  // single cracked beam spanning gap

      // Trapezist aerial rigging & ropes dangling above the bridge bottleneck
      drawPixelRect(ctx, 136, 40, 4, 104, '#1c1814'); // left mast
      drawPixelRect(ctx, 180, 40, 4, 104, '#1c1814'); // right mast
      drawPixelRect(ctx, 134, 42, 52, 4, '#2e251e');  // top crossbar
      drawPixelRect(ctx, 146, 46, 2, 48, '#6b5a4a');  // left trapeze rope
      drawPixelRect(ctx, 172, 46, 2, 48, '#6b5a4a');  // right trapeze rope
      drawPixelRect(ctx, 144, 94, 32, 3, '#8c7662');  // trapeze bar

      // Landmark: streetlamp (solitary Victorian streetlamp on right)
      drawPixelRect(ctx, 246, 94, 8, 86, '#18201c'); // cast iron pole
      drawPixelRect(ctx, 242, 178, 16, 6, '#121815'); // base
      drawPixelRect(ctx, 240, 82, 20, 14, '#242e29'); // lantern frame
      drawPixelRect(ctx, 243, 85, 14, 10, '#d4a34b'); // glowing amber glass
      drawPixelRect(ctx, 246, 88, 8, 5, '#fae196');   // bright filament
      // Amber glow cast on ground
      drawDitherPattern(ctx, 226, 172, 48, 30, '#00000000', '#d4a34b22');

      // Rain streaks across scene
      ctx.fillStyle = '#687a9e33';
      for (let rx = 10; rx < 320; rx += 24) {
        for (let ry = 20; ry < 240; ry += 35) {
          ctx.fillRect(rx + (ry % 10), ry, 1, 8);
        }
      }
    } else if (layerName === 'foreground') {
      // Dark twisted tree branches reaching from upper corners
      drawPixelRect(ctx, 0, 0, 36, 16, '#0a0d14');
      drawPixelRect(ctx, 32, 12, 24, 6, '#0a0d14');
      drawPixelRect(ctx, 280, 0, 40, 20, '#0a0d14');
      drawPixelRect(ctx, 264, 16, 22, 6, '#0a0d14');

      // Wet foreground reeds & rocks in lower corners
      drawPixelRect(ctx, 0, 208, 34, 32, '#0b100d');
      drawPixelRect(ctx, 8, 196, 6, 14, '#101713');
      drawPixelRect(ctx, 18, 192, 4, 18, '#101713');
      drawPixelRect(ctx, 290, 214, 30, 26, '#0b100d');
    }
  }

  // --- THE ABSTRACT LIBRARY (ZONE 4) LAYERS ---
  function drawAbstractLibraryLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Infinite non-Euclidean cosmic library void
      drawPixelRect(ctx, 0, 0, 320, 45, '#12081e');
      drawPixelRect(ctx, 0, 45, 320, 50, '#1c0d30');
      drawPixelRect(ctx, 0, 95, 320, 55, '#281344');

      // Impossible grid lines receding into void
      ctx.fillStyle = '#4c1d95';
      for (let x = 20; x < 320; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(160 + (x - 160) * 0.4, 80);
        ctx.lineTo(x, 150);
        ctx.stroke();
      }

      // Landmark: upside-down-stairs (impossible stone staircases hanging from ceiling)
      drawPixelRect(ctx, 18, 14, 84, 52, '#2e1065');
      for (let s = 0; s < 5; s++) {
        drawPixelRect(ctx, 22 + s * 14, 16 + s * 8, 20, 6, '#7c3aed');
        drawPixelRect(ctx, 22 + s * 14, 22 + s * 8, 20, 4, '#5b21b6');
      }
      drawPixelRect(ctx, 218, 24, 86, 50, '#2e1065');
      for (let s = 0; s < 5; s++) {
        drawPixelRect(ctx, 222 + s * 14, 54 - s * 8, 18, 6, '#7c3aed');
        drawPixelRect(ctx, 222 + s * 14, 60 - s * 8, 18, 4, '#5b21b6');
      }

      // Landmark: void-threshold (spatial tear rift into the cosmic void)
      drawPixelRect(ctx, 126, 25, 68, 115, '#180728');
      drawPixelRect(ctx, 132, 32, 56, 102, '#3b0764');
      drawPixelRect(ctx, 140, 42, 40, 84, '#701a75');
      drawPixelRect(ctx, 148, 54, 24, 62, '#c026d3');
      drawPixelRect(ctx, 156, 68, 8, 38, '#f5d0fe');
      drawPixelRect(ctx, 120, 45, 6, 8, '#38bdf8');
      drawPixelRect(ctx, 196, 75, 7, 7, '#38bdf8');
      drawPixelRect(ctx, 130, 110, 8, 6, '#a855f7');

      // Non-Euclidean tiled perspective floor
      const libTiles = ['#1a0c2e', '#140824', '#23103c', '#0f051c'];
      for (let y = 150, r = 0; y < 240; y += 22, r++) {
        drawPixelRect(ctx, 0, y, 320, 21, libTiles[r % libTiles.length]);
        drawPixelRect(ctx, 0, y + 21, 320, 1, '#4c1d95');
      }
      for (let x = 0; x < 320; x += 32) {
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(x, 150, 1, 90);
      }
    } else if (layerName === 'midground') {
      // Landmark: floating-shelves (towering mahogany bookshelves drifting in zero-g)
      drawPixelRect(ctx, 8, 75, 64, 115, '#3b0a0a');
      drawPixelRect(ctx, 12, 79, 56, 107, '#581c1c');
      for (let sy = 88; sy < 180; sy += 26) {
        drawPixelRect(ctx, 12, sy, 56, 4, '#78350f');
        drawPixelRect(ctx, 16, sy - 18, 8, 18, '#38bdf8');
        drawPixelRect(ctx, 26, sy - 20, 10, 20, '#f43f5e');
        drawPixelRect(ctx, 38, sy - 16, 8, 16, '#fde047');
        drawPixelRect(ctx, 48, sy - 22, 12, 22, '#a855f7');
        drawPixelRect(ctx, 20, sy - 12, 2, 4, '#ffffff');
      }

      drawPixelRect(ctx, 248, 65, 64, 120, '#3b0a0a');
      drawPixelRect(ctx, 252, 69, 56, 112, '#581c1c');
      for (let sy = 78; sy < 175; sy += 26) {
        drawPixelRect(ctx, 252, sy, 56, 4, '#78350f');
        drawPixelRect(ctx, 256, sy - 18, 10, 18, '#10b981');
        drawPixelRect(ctx, 268, sy - 22, 12, 22, '#ec4899');
        drawPixelRect(ctx, 282, sy - 16, 8, 16, '#f97316');
        drawPixelRect(ctx, 292, sy - 20, 10, 20, '#38bdf8');
      }

      // Landmark: catalog-pedestal (Central stone pedestal with CRT catalog terminal)
      drawPixelRect(ctx, 132, 138, 56, 48, '#2e1065');
      drawPixelRect(ctx, 136, 142, 48, 44, '#3b0764');
      drawPixelRect(ctx, 138, 150, 44, 4, '#6b21a8');
      drawPixelRect(ctx, 140, 116, 40, 24, '#1e1b4b');
      drawPixelRect(ctx, 142, 118, 36, 20, '#052e16');
      drawPixelRect(ctx, 145, 122, 30, 3, '#4ade80');
      drawPixelRect(ctx, 145, 127, 24, 2, '#22c55e');
      drawPixelRect(ctx, 145, 131, 20, 2, '#ef4444');
    } else if (layerName === 'foreground') {
      // Landmark: eye-rune (Gigantic cosmic eye rune carved into the foreground floor)
      drawPixelRect(ctx, 105, 188, 110, 48, '#3b0764');
      drawPixelRect(ctx, 110, 192, 100, 40, '#581c87');
      drawPixelRect(ctx, 120, 196, 80, 32, '#7c3aed');
      drawPixelRect(ctx, 140, 200, 40, 24, '#a855f7');
      drawPixelRect(ctx, 150, 204, 20, 16, '#f0abfc');
      drawPixelRect(ctx, 156, 207, 8, 10, '#000000');
    }
  }

  // --- TIMESVILLE LAYERS ---
  function drawTimesvilleLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Permanent amber dusk sky
      drawPixelRect(ctx, 0, 0, 320, 30, '#261622');
      drawPixelRect(ctx, 0, 30, 320, 35, '#48202d');
      drawPixelRect(ctx, 0, 65, 320, 35, '#783832');
      drawPixelRect(ctx, 0, 100, 320, 30, '#b85e3a');
      drawPixelRect(ctx, 0, 130, 320, 20, '#d88544');

      // Landmark: clock-ruin (giant shattered clock tower on left)
      // Stone tower shaft
      drawPixelRect(ctx, 58, 38, 48, 114, '#48201a');
      drawPixelRect(ctx, 62, 42, 40, 108, '#612a22');
      // Brick texture
      for (let by = 46; by < 148; by += 6) {
        drawPixelRect(ctx, 62, by, 40, 1, '#3a1813');
      }
      // Oxidized copper spire / cupola on top
      drawPixelRect(ctx, 66, 18, 32, 20, '#284840');
      drawPixelRect(ctx, 70, 20, 24, 16, '#3a695e');
      drawPixelRect(ctx, 78, 6, 8, 12, '#3a695e'); // pinnacle
      // Fractured clock face
      drawPixelRect(ctx, 66, 52, 32, 32, '#181215'); // bezel
      drawPixelRect(ctx, 68, 54, 28, 28, '#dcd6c5'); // face
      // Cracked glass & missing shard
      drawPixelRect(ctx, 80, 54, 16, 14, '#1c1518'); // jagged broken hole
      drawPixelRect(ctx, 72, 60, 4, 1, '#181215');   // Roman numerals
      drawPixelRect(ctx, 72, 72, 4, 1, '#181215');
      drawPixelRect(ctx, 78, 80, 4, 1, '#181215');
      drawPixelRect(ctx, 80, 68, 2, 2, '#997332');   // exposed brass gear

      // Landmark: storefronts (faded municipal shopfronts on right)
      drawPixelRect(ctx, 194, 76, 116, 76, '#361d18');
      drawPixelRect(ctx, 198, 80, 108, 70, '#4e2822');
      // Weathered striped awning
      for (let ax = 196; ax < 308; ax += 14) {
        drawPixelRect(ctx, ax, 82, 7, 18, '#3a695e');
        drawPixelRect(ctx, ax + 7, 82, 7, 18, '#c49547');
      }
      // Pulled-down security grates
      drawPixelRect(ctx, 204, 102, 44, 48, '#181c22');
      drawPixelRect(ctx, 256, 102, 44, 48, '#181c22');
      for (let gy = 104; gy < 148; gy += 4) {
        drawPixelRect(ctx, 204, gy, 44, 1, '#2c343e');
        drawPixelRect(ctx, 256, gy, 44, 1, '#2c343e');
      }
      // Faded signage
      drawPixelRect(ctx, 206, 74, 94, 6, '#d8aa56');
    } else if (layerName === 'midground') {
      // Landmark: civic-square (stone paved plaza with dramatic long blue shadows)
      drawPixelRect(ctx, 0, 148, 320, 92, '#825634');
      drawPixelRect(ctx, 0, 154, 320, 86, '#99663d');

      // Cobblestone pavement grid
      for (let cy = 156; cy < 240; cy += 12) {
        drawPixelRect(ctx, 0, cy, 320, 1, '#664226');
        const offset = (cy % 24 === 0) ? 0 : 8;
        for (let cx = offset; cx < 320; cx += 16) {
          drawPixelRect(ctx, cx, cy, 1, 12, '#664226');
        }
      }

      // Long diagonal blue dusk shadows cast across square
      drawDitherPattern(ctx, 40, 160, 110, 75, '#00000000', '#18233a55');
      drawDitherPattern(ctx, 190, 165, 120, 70, '#00000000', '#18233a55');

      // Landmark: evidence (clue investigation markers and crime scene markings)
      // Chalk outline
      drawPixelRect(ctx, 134, 178, 28, 2, '#eee8d8');
      drawPixelRect(ctx, 134, 178, 2, 14, '#eee8d8');
      drawPixelRect(ctx, 134, 192, 16, 2, '#eee8d8');
      drawPixelRect(ctx, 150, 192, 2, 18, '#eee8d8');
      drawPixelRect(ctx, 160, 180, 2, 24, '#eee8d8');

      // Yellow evidence marker cones
      // Marker 1
      drawPixelRect(ctx, 128, 174, 8, 8, '#e5c832');
      drawPixelRect(ctx, 131, 175, 2, 6, '#181a20'); // "1"
      // Marker 2
      drawPixelRect(ctx, 166, 172, 8, 8, '#e5c832');
      drawPixelRect(ctx, 168, 174, 4, 2, '#181a20'); // "2"
      drawPixelRect(ctx, 168, 177, 4, 2, '#181a20');
      // Marker 3
      drawPixelRect(ctx, 146, 202, 8, 8, '#e5c832');
      drawPixelRect(ctx, 148, 203, 4, 6, '#181a20'); // "3"

      // Fallen masonry blocks from clock tower
      drawPixelRect(ctx, 92, 166, 14, 10, '#59443c');
      drawPixelRect(ctx, 108, 172, 10, 8, '#4d3a33');
    } else if (layerName === 'foreground') {
      // Landmark: foreground-arch (classical stone colonnade and arch framing scene)
      // Left stone column
      drawPixelRect(ctx, 0, 0, 26, 240, '#1c1514');
      drawPixelRect(ctx, 4, 16, 18, 220, '#281f1d');
      drawPixelRect(ctx, 8, 20, 2, 210, '#3a2e2b'); // fluting highlight
      drawPixelRect(ctx, 14, 20, 2, 210, '#3a2e2b');

      // Right stone column
      drawPixelRect(ctx, 294, 0, 26, 240, '#1c1514');
      drawPixelRect(ctx, 298, 16, 18, 220, '#281f1d');
      drawPixelRect(ctx, 302, 20, 2, 210, '#3a2e2b');
      drawPixelRect(ctx, 308, 20, 2, 210, '#3a2e2b');

      // Top arch beam / architrave spanning across top
      drawPixelRect(ctx, 0, 0, 320, 16, '#1a1312');
      drawPixelRect(ctx, 18, 14, 284, 8, '#241a18');
      drawPixelRect(ctx, 24, 20, 272, 4, '#150f0e');
    }
  }

  // --- COSMIC VOID / PS2 SYSTEM CORE (ZONE 5) LAYERS ---
  function drawCosmicVoidLayer(ctx, layerName) {
    if (layerName === 'background') {
      // 1. Deep cosmic indigo/black PS2 BIOS void
      drawPixelRect(ctx, 0, 0, 320, 50, '#05081c');
      drawPixelRect(ctx, 0, 50, 320, 55, '#0a0e27');
      drawPixelRect(ctx, 0, 105, 320, 55, '#0f1738');
      drawPixelRect(ctx, 0, 160, 320, 80, '#0a0e27');

      // Floating dark crystal cubes drifting in the abyss (PS2 memory blocks)
      const cubes = [
        [36, 32, 14, 18],
        [85, 60, 10, 14],
        [230, 28, 16, 20],
        [275, 75, 12, 16],
        [150, 20, 8, 10]
      ];
      for (const [cx, cy, cw, ch] of cubes) {
        drawPixelRect(ctx, cx, cy, cw, ch, '#001a4d');
        drawPixelRect(ctx, cx + 1, cy + 1, cw - 2, ch - 2, '#002b66');
        drawPixelRect(ctx, cx + 2, cy + 2, 2, ch - 4, '#0055ff');
        drawPixelRect(ctx, cx + 2, cy + 2, cw - 4, 2, '#38bdf8');
      }

      // Landmark: cosmic-clock (giant frozen cosmic clock face floating in the abyss: 23:59:59)
      // Clock halo & outer ring
      drawPixelRect(ctx, 110, 14, 100, 100, '#030612');
      drawPixelRect(ctx, 112, 16, 96, 96, '#0f1738');
      drawPixelRect(ctx, 116, 20, 88, 88, '#1e1b4b');
      drawPixelRect(ctx, 120, 24, 80, 80, '#0a0e27');
      
      // Clock Roman markers / tick lines
      drawPixelRect(ctx, 158, 26, 4, 8, '#38bdf8'); // 12
      drawPixelRect(ctx, 158, 94, 4, 8, '#38bdf8'); // 6
      drawPixelRect(ctx, 122, 62, 8, 4, '#38bdf8'); // 9
      drawPixelRect(ctx, 190, 62, 8, 4, '#38bdf8'); // 3
      
      // Hour & Minute hands stopped just one second before midnight (23:59:59)
      drawPixelRect(ctx, 159, 36, 2, 28, '#f43f5e'); // hour hand
      drawPixelRect(ctx, 157, 30, 2, 34, '#ffd700'); // minute hand
      drawPixelRect(ctx, 160, 30, 1, 35, '#ff0055'); // thin red second hand
      drawPixelRect(ctx, 157, 61, 6, 6, '#ffffff');  // center pivot jewel

      // Digital red readout: 23:59:59
      drawPixelRect(ctx, 134, 76, 52, 12, '#050814');
      drawPixelRect(ctx, 138, 80, 44, 4, '#ef4444');

      // Grid perspective floor receding into infinite BIOS abyss
      ctx.fillStyle = '#002b66';
      for (let x = 0; x <= 320; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 150);
        ctx.lineTo(160 + (x - 160) * 0.2, 100);
        ctx.stroke();
      }
    } else if (layerName === 'midground') {
      // Void floor dais
      drawPixelRect(ctx, 0, 150, 320, 90, '#070a1a');
      drawPixelRect(ctx, 0, 154, 320, 86, '#0b1028');

      // Glowing blue grid floor
      for (let y = 156; y < 240; y += 18) {
        drawPixelRect(ctx, 0, y, 320, 1, '#0055ff');
      }
      for (let x = 0; x < 320; x += 32) {
        drawPixelRect(ctx, x, 150, 1, 90, '#002b66');
      }

      // Landmark: ps2-monoliths (Translucent blue BIOS memory towers reminiscent of PS2 Seven Towers)
      // Monolith 1 (Left background)
      drawPixelRect(ctx, 24, 70, 28, 100, '#001a4d');
      drawPixelRect(ctx, 26, 72, 24, 96, '#002b66');
      drawPixelRect(ctx, 28, 74, 20, 92, '#0055ff');
      drawPixelRect(ctx, 26, 72, 2, 96, '#38bdf8'); // glowing edge

      // Monolith 2 (Left foreground)
      drawPixelRect(ctx, 60, 95, 34, 90, '#001a4d');
      drawPixelRect(ctx, 63, 98, 28, 84, '#002b66');
      drawPixelRect(ctx, 66, 101, 22, 78, '#0055ff');
      drawPixelRect(ctx, 63, 98, 3, 84, '#93c5fd');

      // Monolith 3 (Right)
      drawPixelRect(ctx, 230, 80, 32, 98, '#001a4d');
      drawPixelRect(ctx, 233, 83, 26, 92, '#002b66');
      drawPixelRect(ctx, 236, 86, 20, 86, '#0055ff');
      drawPixelRect(ctx, 256, 83, 3, 92, '#38bdf8');

      // Monolith 4 (Far right)
      drawPixelRect(ctx, 274, 62, 26, 110, '#001a4d');
      drawPixelRect(ctx, 276, 64, 22, 106, '#002b66');
      drawPixelRect(ctx, 278, 66, 18, 102, '#0055ff');
      drawPixelRect(ctx, 292, 64, 2, 106, '#93c5fd');

      // Landmark: void-altar (Central floating obsidian / lapis altar with the glowing missing KTM)
      // Stepped altar base
      drawPixelRect(ctx, 120, 142, 80, 48, '#03050d');
      drawPixelRect(ctx, 126, 146, 68, 40, '#001a4d');
      drawPixelRect(ctx, 132, 150, 56, 32, '#002b66');
      drawPixelRect(ctx, 138, 154, 44, 24, '#0055ff');
      
      // Altar pillar pedestal
      drawPixelRect(ctx, 146, 126, 28, 26, '#03050d');
      drawPixelRect(ctx, 148, 128, 24, 22, '#002b66');
      drawPixelRect(ctx, 150, 130, 20, 4, '#38bdf8');

      // Stasis particle glow surrounding the KTM
      drawDitherPattern(ctx, 140, 100, 40, 28, '#00000000', '#ffd70033');

      // THE MISSING KTM (Kartu Tanda Mahasiswa) hovering in stasis
      drawPixelRect(ctx, 147, 104, 26, 17, '#000000'); // card border drop-shadow
      drawPixelRect(ctx, 148, 105, 24, 15, '#ffd700'); // gold card laminate
      drawPixelRect(ctx, 150, 107, 20, 11, '#ffffff'); // card surface
      // University header & photo box
      drawPixelRect(ctx, 151, 108, 18, 2, '#1e3a8a'); // blue header
      drawPixelRect(ctx, 152, 111, 5, 6, '#f43f5e');  // Mau photo placeholder
      drawPixelRect(ctx, 158, 112, 10, 1, '#1e293b'); // student name line
      drawPixelRect(ctx, 158, 114, 8, 1, '#64748b');  // NIM line
      drawPixelRect(ctx, 158, 116, 9, 1, '#ffd700');  // gold hologram chip
    } else if (layerName === 'foreground') {
      // Landmark: lost-relics (Silhouettes of abandoned student IDs, textbooks, broken glasses)
      // Abandoned textbook stack
      drawPixelRect(ctx, 14, 208, 28, 8, '#0f172a');
      drawPixelRect(ctx, 16, 210, 24, 4, '#1e293b');
      drawPixelRect(ctx, 12, 216, 32, 10, '#0f172a');
      drawPixelRect(ctx, 14, 218, 28, 6, '#334155');
      // Broken glasses on ground
      drawPixelRect(ctx, 50, 222, 6, 4, '#38bdf8');
      drawPixelRect(ctx, 58, 222, 6, 4, '#38bdf8');
      drawPixelRect(ctx, 56, 223, 2, 1, '#94a3b8');

      // Lost student ID floating in abyss
      drawPixelRect(ctx, 280, 214, 18, 12, '#0f172a');
      drawPixelRect(ctx, 281, 215, 16, 10, '#475569');
      drawPixelRect(ctx, 283, 217, 4, 5, '#ef4444');

      // Landmark: proctor-domain (Eldritch ash-black tendrils and looming needle jaw silhouettes)
      // Upper corner creeping eldritch black spikes
      drawPixelRect(ctx, 0, 0, 48, 26, '#030508');
      drawPixelRect(ctx, 0, 26, 32, 18, '#030508');
      drawPixelRect(ctx, 0, 44, 18, 18, '#030508');
      drawPixelRect(ctx, 270, 0, 50, 26, '#030508');
      drawPixelRect(ctx, 286, 26, 34, 18, '#030508');
      drawPixelRect(ctx, 302, 44, 18, 18, '#030508');

      // Looming needle jaw silhouettes framing the bottom corners
      drawPixelRect(ctx, 0, 216, 42, 24, '#030508');
      drawPixelRect(ctx, 276, 214, 44, 26, '#030508');
      for (let needle = 0; needle < 4; needle++) {
        drawPixelRect(ctx, 280 + needle * 8, 208, 2, 8, '#e2e8f0'); // proctor teeth hint
      }
    }
  }

  function drawRoomLayer(roomId, layerName, documentRef) {
    const doc = documentRef || (typeof document !== 'undefined' ? document : null);
    if (!doc || !doc.createElement) return null;

    const canvas = doc.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const resolvedId = resolveRoomId(roomId);
    const scene = ROOM_SCENES[resolvedId];
    if (!scene) return canvas;

    if (resolvedId === 'MAU_BEDROOM') {
      drawMauBedroomLayer(ctx, layerName);
    } else if (resolvedId === 'CAMPUS_HALLWAY') {
      drawCampusHallwayLayer(ctx, layerName);
    } else if (resolvedId === 'NIGHT_QUAD') {
      drawNightQuadLayer(ctx, layerName);
    } else if (resolvedId === 'ABSTRACT_LIBRARY') {
      drawAbstractLibraryLayer(ctx, layerName);
    } else if (resolvedId === 'COSMIC_VOID') {
      drawCosmicVoidLayer(ctx, layerName);
    } else {
      // Default fallback layer drawing for rooms before their redesign task
      if (layerName === 'background') {
        ctx.fillStyle = scene.clearColor || '#050509';
        ctx.fillRect(0, 0, 320, 240);
        ctx.fillStyle = '#10141e';
        ctx.fillRect(0, 170, 320, 70);
      }
    }

    return canvas;
  }

  // --- CHARACTER SPRITES (64x64) ---
  function drawCharacterFrame(characterId, state, frame, documentRef, targetCanvas) {
    const doc = documentRef || (typeof document !== 'undefined' ? document : null);
    if (!doc && !targetCanvas) return null;

    const validIds = ['MAU', 'CING', 'JOE', 'PROCTOR', 'MELLOW', 'CLOCKY', 'AI', 'TRAPEZIST', 'HENRY'];
    if (!validIds.includes(characterId)) return null;

    const canvas = targetCanvas || (doc && doc.createElement ? doc.createElement('canvas') : null);
    if (!canvas) return null;
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.clearRect(0, 0, 64, 64);

    const isWalk = (state === 'walk');
    const f = frame || 0;
    const step = isWalk ? (f % 2) : 0;

    if (characterId === 'MAU') {
      const yOffset = step ? -1 : 0;
      const hairSway = step ? 1 : 0;

      // Legs / Dark cargo pants & sneakers
      if (step === 0) {
        drawPixelRect(ctx, 25, 46 + yOffset, 5, 10, '#1a1a24'); // left leg
        drawPixelRect(ctx, 34, 46 + yOffset, 5, 10, '#1a1a24'); // right leg
        drawPixelRect(ctx, 23, 56 + yOffset, 7, 4, '#e0e0ea'); // left sneaker
        drawPixelRect(ctx, 34, 56 + yOffset, 7, 4, '#e0e0ea'); // right sneaker
        drawPixelRect(ctx, 24, 58 + yOffset, 5, 2, '#4361ee'); // blue accent
        drawPixelRect(ctx, 35, 58 + yOffset, 5, 2, '#4361ee');
      } else {
        drawPixelRect(ctx, 23, 45 + yOffset, 6, 11, '#1a1a24');
        drawPixelRect(ctx, 35, 47 + yOffset, 6, 9, '#1a1a24');
        drawPixelRect(ctx, 21, 55 + yOffset, 8, 4, '#e0e0ea');
        drawPixelRect(ctx, 36, 56 + yOffset, 7, 4, '#e0e0ea');
        drawPixelRect(ctx, 22, 57 + yOffset, 6, 2, '#4361ee');
        drawPixelRect(ctx, 37, 58 + yOffset, 5, 2, '#4361ee');
      }

      // Voluminous flowing white hair (Back Layer)
      drawPixelRect(ctx, 16 - hairSway, 14 + yOffset, 32, 28, '#f5f5fa');
      drawPixelRect(ctx, 14 - hairSway, 18 + yOffset, 36, 22, '#eaeaf2');
      drawPixelRect(ctx, 12 - hairSway, 24 + yOffset, 8, 18, '#dcdcfa'); // left wavy lock
      drawPixelRect(ctx, 44 + hairSway, 24 + yOffset, 8, 18, '#dcdcfa'); // right wavy lock

      // Black streetwear oversized t-shirt
      drawPixelRect(ctx, 22, 30 + yOffset, 20, 17, '#0d0d14'); // torso
      drawPixelRect(ctx, 18, 31 + yOffset, 5, 10, '#0d0d14');  // left sleeve
      drawPixelRect(ctx, 41, 31 + yOffset, 5, 10, '#0d0d14');  // right sleeve
      drawPixelRect(ctx, 18, 41 + yOffset, 4, 4, '#fedbc7');   // left hand
      drawPixelRect(ctx, 42, 41 + yOffset, 4, 4, '#fedbc7');   // right hand
      // White streetwear graphic print / kanji motif
      drawPixelRect(ctx, 27, 34 + yOffset, 10, 2, '#ffffff');
      drawPixelRect(ctx, 31, 36 + yOffset, 2, 7, '#ffffff');
      drawPixelRect(ctx, 28, 39 + yOffset, 8, 2, '#ff3366');

      // Neck & Face
      drawPixelRect(ctx, 29, 27 + yOffset, 6, 4, '#fedbc7'); // neck
      drawPixelRect(ctx, 23, 13 + yOffset, 18, 15, '#fedbc7'); // face base
      drawPixelRect(ctx, 24, 26 + yOffset, 16, 2, '#f4a49c'); // chin shadow

      // Concentric Spiral Eyes (Blue, Yellow, Red Rings)
      // Left Eye
      drawPixelRect(ctx, 25, 17 + yOffset, 5, 5, '#1e3a8a');
      drawPixelRect(ctx, 26, 18 + yOffset, 3, 3, '#f59e0b');
      drawPixelRect(ctx, 27, 19 + yOffset, 1, 1, '#ef4444');
      // Right Eye
      drawPixelRect(ctx, 34, 17 + yOffset, 5, 5, '#1e3a8a');
      drawPixelRect(ctx, 35, 18 + yOffset, 3, 3, '#f59e0b');
      drawPixelRect(ctx, 36, 19 + yOffset, 1, 1, '#ef4444');

      // Cute blush marks
      drawPixelRect(ctx, 24, 22 + yOffset, 3, 1, '#f43f5e');
      drawPixelRect(ctx, 37, 22 + yOffset, 3, 1, '#f43f5e');
      // Gentle mouth
      drawPixelRect(ctx, 30, 24 + yOffset, 4, 1, '#b91c1c');

      // Wavy white hair bangs & front locks (Front Layer)
      drawPixelRect(ctx, 21, 10 + yOffset, 22, 6, '#ffffff');
      drawPixelRect(ctx, 23, 7 + yOffset, 18, 4, '#ffffff');
      drawPixelRect(ctx, 20, 14 + yOffset, 4, 15, '#ffffff');
      drawPixelRect(ctx, 40, 14 + yOffset, 4, 15, '#ffffff');
      drawPixelRect(ctx, 26, 12 + yOffset, 3, 4, '#f0f0f8');
      drawPixelRect(ctx, 33, 12 + yOffset, 3, 4, '#f0f0f8');
    } else if (characterId === 'CING') {
      const pounce = (f % 2 === 1) ? -2 : 0;
      const tailWiggle = (f % 2 === 1) ? 2 : -2;

      // Electric aura / lightning sparks around Cing
      drawPixelRect(ctx, 16, 28 + pounce, 2, 4, '#fef08a');
      drawPixelRect(ctx, 46, 32 + pounce, 3, 2, '#fde047');
      drawPixelRect(ctx, 20, 48 + pounce, 2, 3, '#fde047');
      drawPixelRect(ctx, 42, 20 + pounce, 2, 2, '#fef08a');

      // Pointed black cat ears
      drawPixelRect(ctx, 22, 14 + pounce, 6, 8, '#0a0a0f');
      drawPixelRect(ctx, 36, 14 + pounce, 6, 8, '#0a0a0f');
      drawPixelRect(ctx, 24, 17 + pounce, 3, 4, '#f472b6'); // pink inner ear
      drawPixelRect(ctx, 37, 17 + pounce, 3, 4, '#f472b6');

      // Round sleek black cat head
      drawPixelRect(ctx, 20, 20 + pounce, 24, 18, '#0f1016');
      drawPixelRect(ctx, 22, 18 + pounce, 20, 22, '#0f1016');

      // Enormous glowing orange cat eyes with star glints
      drawPixelRect(ctx, 22, 24 + pounce, 8, 8, '#ea580c');
      drawPixelRect(ctx, 23, 25 + pounce, 6, 6, '#fbbf24');
      drawPixelRect(ctx, 25, 26 + pounce, 2, 4, '#111827');
      drawPixelRect(ctx, 24, 25 + pounce, 2, 2, '#ffffff');

      drawPixelRect(ctx, 34, 24 + pounce, 8, 8, '#ea580c');
      drawPixelRect(ctx, 35, 25 + pounce, 6, 6, '#fbbf24');
      drawPixelRect(ctx, 37, 26 + pounce, 2, 4, '#111827');
      drawPixelRect(ctx, 36, 25 + pounce, 2, 2, '#ffffff');

      // White vampire/cat fangs & pink nose
      drawPixelRect(ctx, 31, 31 + pounce, 2, 2, '#fb7185');
      drawPixelRect(ctx, 28, 34 + pounce, 2, 3, '#ffffff');
      drawPixelRect(ctx, 34, 34 + pounce, 2, 3, '#ffffff');

      // Cat body & paws
      drawPixelRect(ctx, 22, 36 + pounce, 20, 18, '#0a0a0f');
      drawPixelRect(ctx, 20, 48 + pounce, 7, 7, '#151520');
      drawPixelRect(ctx, 37, 48 + pounce, 7, 7, '#151520');
      drawPixelRect(ctx, 21, 53 + pounce, 5, 2, '#38bdf8');

      // Curving lightning tail
      drawPixelRect(ctx, 42, 42 + pounce, 4, 10, '#0a0a0f');
      drawPixelRect(ctx, 44 + tailWiggle, 36 + pounce, 4, 8, '#0a0a0f');
      drawPixelRect(ctx, 46 + tailWiggle, 32 + pounce, 4, 6, '#fde047');
    } else if (characterId === 'JOE') {
      const yOffset = step ? -1 : 0;

      // Slacks & casual slides
      drawPixelRect(ctx, 25, 46 + yOffset, 5, 10, '#27272a');
      drawPixelRect(ctx, 34, 46 + yOffset, 5, 10, '#27272a');
      drawPixelRect(ctx, 23, 56 + yOffset, 7, 3, '#09090b');
      drawPixelRect(ctx, 34, 56 + yOffset, 7, 3, '#09090b');

      // White knit sweater with cyan clouds
      drawPixelRect(ctx, 21, 28 + yOffset, 22, 19, '#f4f4f5');
      drawPixelRect(ctx, 16, 29 + yOffset, 6, 14, '#f4f4f5');
      drawPixelRect(ctx, 42, 29 + yOffset, 6, 14, '#f4f4f5');
      drawPixelRect(ctx, 17, 43 + yOffset, 4, 3, '#fed7aa');
      drawPixelRect(ctx, 43, 43 + yOffset, 4, 3, '#fed7aa');
      // Pastel cyan cloud patterns
      drawPixelRect(ctx, 25, 34 + yOffset, 8, 5, '#38bdf8');
      drawPixelRect(ctx, 24, 36 + yOffset, 10, 3, '#38bdf8');
      drawPixelRect(ctx, 34, 38 + yOffset, 6, 4, '#7dd3fc');

      // Neck & Face
      drawPixelRect(ctx, 29, 25 + yOffset, 6, 4, '#fed7aa');
      drawPixelRect(ctx, 24, 14 + yOffset, 16, 13, '#fed7aa');

      // Sleepy half-lidded light cyan eyes
      drawPixelRect(ctx, 26, 18 + yOffset, 4, 2, '#38bdf8');
      drawPixelRect(ctx, 26, 17 + yOffset, 4, 1, '#18181b');
      drawPixelRect(ctx, 34, 18 + yOffset, 4, 2, '#38bdf8');
      drawPixelRect(ctx, 34, 17 + yOffset, 4, 1, '#18181b');

      // Golden bar drop earring on left ear
      drawPixelRect(ctx, 21, 20 + yOffset, 2, 2, '#eab308');
      drawPixelRect(ctx, 21, 22 + yOffset, 1, 5, '#facc15');

      // Messy shaggy white hair
      drawPixelRect(ctx, 22, 9 + yOffset, 20, 7, '#ffffff');
      drawPixelRect(ctx, 20, 12 + yOffset, 6, 10, '#ffffff');
      drawPixelRect(ctx, 38, 12 + yOffset, 6, 10, '#ffffff');
      drawPixelRect(ctx, 24, 6 + yOffset, 16, 4, '#e4e4e7');

      // Low side braid draped over shoulder
      drawPixelRect(ctx, 38, 22 + yOffset, 4, 6, '#ffffff');
      drawPixelRect(ctx, 39, 28 + yOffset, 3, 6, '#e4e4e7');
      drawPixelRect(ctx, 40, 34 + yOffset, 2, 4, '#38bdf8');
    } else if (characterId === 'PROCTOR') {
      const jitter = (f % 2 === 1) ? 1 : -1;

      // Dark ethereal academic shroud / cosmic robe
      drawPixelRect(ctx, 16 - jitter, 28, 32 + (jitter * 2), 34, '#09090e');
      drawPixelRect(ctx, 12, 34, 40, 26, '#050508');
      drawPixelRect(ctx, 8, 44, 48, 18, '#020204');

      // Eldritch violet rune on robe chest
      drawPixelRect(ctx, 29, 36, 6, 8, '#7c3aed');
      drawPixelRect(ctx, 27, 39, 10, 2, '#c084fc');

      // Elongated ash-grey gaunt skull / face
      drawPixelRect(ctx, 23, 6, 18, 24, '#94a3b8');
      drawPixelRect(ctx, 21, 10, 22, 18, '#64748b');

      // Large hollow circular unblinking black eye sockets
      drawPixelRect(ctx, 24, 10, 6, 6, '#000000');
      drawPixelRect(ctx, 34, 10, 6, 6, '#000000');
      drawPixelRect(ctx, 26, 12, 2, 2, '#ef4444');
      drawPixelRect(ctx, 36, 12, 2, 2, '#ef4444');

      // Gaping bottomless pitch-black jaw stretching down
      drawPixelRect(ctx, 24, 18, 16, 14, '#000000');
      drawPixelRect(ctx, 25, 17, 14, 2, '#ffffff');
      drawPixelRect(ctx, 25, 30, 14, 2, '#ffffff');
      // Needle teeth
      drawPixelRect(ctx, 26, 19, 1, 2, '#ffffff');
      drawPixelRect(ctx, 29, 19, 1, 2, '#ffffff');
      drawPixelRect(ctx, 32, 19, 1, 2, '#ffffff');
      drawPixelRect(ctx, 35, 19, 1, 2, '#ffffff');
      drawPixelRect(ctx, 27, 29, 1, 2, '#ffffff');
      drawPixelRect(ctx, 30, 29, 1, 2, '#ffffff');
      drawPixelRect(ctx, 33, 29, 1, 2, '#ffffff');
    } else if (characterId === 'MELLOW') {
      // MELLOW: Blue tunic, white head, red cap, button eyes
      const yOffset = step ? -1 : 0;

      // Legs / Feet
      if (step === 0) {
        drawPixelRect(ctx, 26, 48 + yOffset, 5, 8, '#243068');
        drawPixelRect(ctx, 33, 48 + yOffset, 5, 8, '#243068');
        drawPixelRect(ctx, 24, 55 + yOffset, 7, 3, '#141a38');
        drawPixelRect(ctx, 33, 55 + yOffset, 7, 3, '#141a38');
      } else {
        drawPixelRect(ctx, 23, 47 + yOffset, 6, 8, '#243068');
        drawPixelRect(ctx, 35, 49 + yOffset, 6, 7, '#243068');
        drawPixelRect(ctx, 21, 54 + yOffset, 8, 3, '#141a38');
        drawPixelRect(ctx, 36, 55 + yOffset, 7, 3, '#141a38');
      }

      // Blue tunic body
      drawPixelRect(ctx, 24, 30 + yOffset, 16, 18, '#5264b8');
      drawPixelRect(ctx, 26, 32 + yOffset, 12, 16, '#6577cf'); // highlight
      drawPixelRect(ctx, 20, 32 + yOffset, 4, 12, '#384896');  // left arm
      drawPixelRect(ctx, 40, 32 + yOffset, 4, 12, '#384896');  // right arm
      drawPixelRect(ctx, 19, 43 + yOffset, 5, 4, '#ddd9cb');   // white mitten left
      drawPixelRect(ctx, 40, 43 + yOffset, 5, 4, '#ddd9cb');   // white mitten right

      // Head (white sphere)
      drawPixelRect(ctx, 23, 14 + yOffset, 18, 17, '#ffffff');
      drawPixelRect(ctx, 22, 16 + yOffset, 20, 13, '#ffffff');
      drawPixelRect(ctx, 24, 28 + yOffset, 16, 3, '#d8d4c6'); // jaw shadow

      // Red Cap
      drawPixelRect(ctx, 22, 10 + yOffset, 20, 6, '#c72b31');
      drawPixelRect(ctx, 24, 7 + yOffset, 16, 4, '#c72b31');
      drawPixelRect(ctx, 27, 4 + yOffset, 10, 4, '#9e1f24');
      drawPixelRect(ctx, 38, 14 + yOffset, 6, 3, '#c72b31'); // visor

      // Eyes (black buttons)
      drawPixelRect(ctx, 27, 19 + yOffset, 4, 5, '#182342');
      drawPixelRect(ctx, 35, 19 + yOffset, 4, 5, '#182342');
      drawPixelRect(ctx, 28, 20 + yOffset, 1, 2, '#ffffff'); // glint
      drawPixelRect(ctx, 36, 20 + yOffset, 1, 2, '#ffffff');
    } else if (characterId === 'CLOCKY') {
      // CLOCKY: Golden alarm clock companion with bells and winding key
      const bounce = (f % 2 === 1) ? -2 : 0;

      // Twin bells on top
      drawPixelRect(ctx, 20, 16 + bounce, 8, 6, '#b89620');
      drawPixelRect(ctx, 36, 16 + bounce, 8, 6, '#b89620');
      drawPixelRect(ctx, 22, 18 + bounce, 4, 3, '#fae196');
      drawPixelRect(ctx, 38, 18 + bounce, 4, 3, '#fae196');
      // Top handle & hammer
      drawPixelRect(ctx, 28, 15 + bounce, 8, 3, '#d8cb6c');
      drawPixelRect(ctx, 31, 12 + bounce, 2, 4, '#997e1a');

      // Clock round body
      drawPixelRect(ctx, 18, 22 + bounce, 28, 28, '#8c7014');
      drawPixelRect(ctx, 20, 24 + bounce, 24, 24, '#d4a34b');
      drawPixelRect(ctx, 22, 26 + bounce, 20, 20, '#fcedb4'); // dial

      // Clock face ticks and hands
      drawPixelRect(ctx, 31, 28 + bounce, 2, 2, '#181215'); // 12
      drawPixelRect(ctx, 31, 42 + bounce, 2, 2, '#181215'); // 6
      drawPixelRect(ctx, 24, 35 + bounce, 2, 2, '#181215'); // 9
      drawPixelRect(ctx, 38, 35 + bounce, 2, 2, '#181215'); // 3
      // Cartoon face / hands
      drawPixelRect(ctx, 31, 34 + bounce, 2, 2, '#c72b31');
      drawPixelRect(ctx, 31, 30 + bounce, 2, 5, '#181215'); // hour hand
      drawPixelRect(ctx, 32, 35 + bounce, 5, 2, '#c72b31'); // minute hand

      // Feet
      drawPixelRect(ctx, 21, 50 + bounce, 5, 4, '#8c7014');
      drawPixelRect(ctx, 38, 50 + bounce, 5, 4, '#8c7014');
    } else if (characterId === 'AI') {
      // STRANGE AI: Menacing cathode ray monitor with green vector wireframe face
      drawPixelRect(ctx, 12, 12, 40, 36, '#28322e');
      drawPixelRect(ctx, 14, 14, 36, 32, '#18201c');
      drawPixelRect(ctx, 16, 16, 32, 26, '#08140e'); // phosphor tube

      // Glowing vector face
      drawPixelRect(ctx, 20, 22, 8, 6, '#48db73'); // left eye
      drawPixelRect(ctx, 36, 22, 8, 6, '#48db73'); // right eye
      drawPixelRect(ctx, 24, 34, 16, 4, '#c72b31'); // malicious mouth
      drawPixelRect(ctx, 26, 38, 12, 2, '#c72b31');

      // Stand
      drawPixelRect(ctx, 26, 48, 12, 6, '#202824');
      drawPixelRect(ctx, 20, 54, 24, 4, '#18201c');
    } else if (characterId === 'TRAPEZIST') {
      // THE TRAPEZIST: Gaunt circus acrobat in crimson leotard gripping trapeze
      const swing = (f % 2 === 1) ? 2 : -2;

      // Trapeze ropes
      drawPixelRect(ctx, 18, 0, 2, 30, '#8c7662');
      drawPixelRect(ctx, 44, 0, 2, 30, '#8c7662');
      drawPixelRect(ctx, 16, 29, 32, 3, '#a38d78'); // bar

      // Arms gripping bar
      drawPixelRect(ctx, 20 + swing, 28, 4, 10, '#ddd9cb');
      drawPixelRect(ctx, 40 + swing, 28, 4, 10, '#ddd9cb');

      // Head & pale porcelain mask
      drawPixelRect(ctx, 26 + swing, 32, 12, 12, '#ddd9cb');
      drawPixelRect(ctx, 28 + swing, 36, 2, 2, '#181218'); // left eye
      drawPixelRect(ctx, 34 + swing, 36, 2, 2, '#181218'); // right eye
      drawPixelRect(ctx, 30 + swing, 40, 4, 2, '#c72b31'); // red painted mouth

      // Slender torso in burgundy leotard
      drawPixelRect(ctx, 27 + swing, 44, 10, 12, '#75232d');
      // Dangling acrobat legs
      drawPixelRect(ctx, 28 + swing, 56, 3, 8, '#241a20');
      drawPixelRect(ctx, 33 + swing, 56, 3, 8, '#241a20');
    } else if (characterId === 'HENRY') {
      // HENRY: Uncanny, jarring incompatible detail, high-contrast glitching figure
      const glitch = (f % 2 === 1) ? 1 : -1;

      // Glitch chromatic displacement bars
      drawPixelRect(ctx, 20 - glitch, 16, 24, 38, '#ff0055');
      drawPixelRect(ctx, 20 + glitch, 16, 24, 38, '#00ffff');

      // Main stark black & white figure
      drawPixelRect(ctx, 20, 16, 24, 38, '#050809');
      // Stark pale porcelain face
      drawPixelRect(ctx, 24, 18, 16, 16, '#f0f5f5');
      // Realistic unblinking piercing black eyes
      drawPixelRect(ctx, 27, 23, 3, 4, '#000000');
      drawPixelRect(ctx, 34, 23, 3, 4, '#000000');
      drawPixelRect(ctx, 28, 24, 1, 1, '#ffffff'); // eerie glint
      drawPixelRect(ctx, 35, 24, 1, 1, '#ffffff');

      // Thin unnerving smile
      drawPixelRect(ctx, 28, 30, 8, 1, '#000000');
      drawPixelRect(ctx, 27, 29, 1, 2, '#000000');
      drawPixelRect(ctx, 36, 29, 1, 2, '#000000');

      // Suit body
      drawPixelRect(ctx, 22, 34, 20, 20, '#101416');
      drawPixelRect(ctx, 28, 34, 8, 8, '#f0f5f5'); // shirt
      drawPixelRect(ctx, 31, 36, 2, 10, '#c72b31'); // red tie
    }

    return canvas;
  }

  return {
    ROOM_SCENES,
    INTERACTION_RECTS,
    isEmbeddedInteraction,
    interactionRectToWorld,
    normalizedBoundsToViewport,
    resolveRoomId,
    validateRoomScene,
    pointInPolygon,
    constrainToWalkArea,
    screenToWalkPoint,
    drawRoomLayer,
    drawCharacterFrame
  };
});

