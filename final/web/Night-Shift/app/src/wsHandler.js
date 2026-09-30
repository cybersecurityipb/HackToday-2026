const cookie = require('cookie');
const { exec } = require('child_process');
const { getSession, COOKIE_NAME } = require('./auth');
const { cameras } = require('./data');

const PUBLIC_CAMERA_IDS = new Set(cameras.map((c) => c.id));

// Verifies that the connected session is allowed to view a given
// camera. Applied for the normal camera range.
function isAuthorizedForCamera(session, cameraId) {
  return Boolean(session) && PUBLIC_CAMERA_IDS.has(cameraId);
}

function send(ws, payload) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function handleConnection(ws, req) {
  const cookies = cookie.parse(req.headers.cookie || '');
  const session = getSession(cookies[COOKIE_NAME]);

  if (!session) {
    send(ws, { type: 'error', message: 'unauthenticated' });
    ws.close();
    return;
  }

  ws.maintenanceNode = null; // set once a maintenance node has been reached

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch (e) {
      return send(ws, { type: 'error', message: 'invalid JSON' });
    }

    if (!msg || typeof msg.type !== 'string') {
      return send(ws, { type: 'error', message: 'missing type' });
    }

    switch (msg.type) {
      case 'camera.subscribe':
        return handleCameraSubscribe(ws, session, msg);
      case 'maintenance.command':
        return handleMaintenanceCommand(ws, msg);
      default:
        return send(ws, { type: 'error', message: 'unknown type' });
    }
  });
}

function handleCameraSubscribe(ws, session, msg) {
  const cameraId = Number(msg.camera);

  if (!Number.isInteger(cameraId)) {
    return send(ws, { type: 'error', message: 'invalid camera id' });
  }

  // Internal telemetry/maintenance nodes use a separate numbering
  // range (90+) and are serviced directly by the maintenance
  // subsystem rather than the regular camera authorization path.
  if (cameraId >= 90) {
    return send(ws, {
      type: 'maintenance.console',
      node: `MT-${cameraId}`,
      status: 'DEGRADED',
      commands: ['status', 'diagnostics', 'restart', 'logs'],
    });
  }

  if (!isAuthorizedForCamera(session, cameraId)) {
    return send(ws, { type: 'error', message: 'camera not found' });
  }

  const cam = cameras.find((c) => c.id === cameraId);
  return send(ws, {
    type: 'camera.frame',
    camera: cam.id,
    location: cam.location,
    online: true,
    timestamp: new Date().toISOString(),
  });
}

// Runs the maintenance-tool CLI for a diagnostic action on a node.
// The action string is passed straight through to the shell, mirroring
// how the real internal tool is invoked by the maintenance subsystem.
function handleMaintenanceCommand(ws, msg) {
  const node = String(msg.node || '');
  const action = String(msg.command || '');

  if (!/^MT-\d+$/.test(node)) {
    return send(ws, { type: 'error', message: 'unknown node' });
  }

  const cmd = `/app/tools/maintenance-tool --node ${node} --action ${action}`;

  exec(cmd, { timeout: 5000, shell: '/bin/sh' }, (err, stdout, stderr) => {
    const output = (stdout || '') + (stderr || '');
    send(ws, {
      type: 'maintenance.output',
      node,
      output: output.trim() || (err ? err.message : ''),
    });
  });
}

module.exports = { handleConnection };
