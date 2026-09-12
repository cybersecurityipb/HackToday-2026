const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { createCanvas, ImageData } = require('@napi-rs/canvas');

let cachedVillainImageData = null;
function getVillainImageData() {
    if (cachedVillainImageData) {
        return cachedVillainImageData;
    }

    const rawPath = path.join(__dirname, 'assets', 'villain.raw');
    const jpgPath = path.join(__dirname, 'assets', 'villain.jpg');

    if (!fs.existsSync(rawPath) && fs.existsSync(jpgPath)) {
        try {
            const script = 'const { loadImage, createCanvas } = require("@napi-rs/canvas"); const fs = require("fs"); loadImage(' + JSON.stringify(jpgPath) + ').then(img => { const c = createCanvas(img.width, img.height); const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0); const data = ctx.getImageData(0, 0, img.width, img.height); fs.writeFileSync(' + JSON.stringify(rawPath) + ', Buffer.from(data.data.buffer)); });';
            execFileSync(process.execPath, ['-e', script], { windowsHide: true });
        } catch (err) {}
    }

    if (fs.existsSync(rawPath)) {
        const raw = fs.readFileSync(rawPath);
        cachedVillainImageData = new ImageData(
            new Uint8ClampedArray(raw.buffer, raw.byteOffset, raw.byteLength),
            736,
            1308
        );
        return cachedVillainImageData;
    }

    return null;
}

function generateJumpscareCertificate(flag) {
    const width = 736;
    const height = 1308;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    const imgData = getVillainImageData();
    if (imgData) {
        ctx.putImageData(imgData, 0, 0);
    } else {
        ctx.fillStyle = '#050205';
        ctx.fillRect(0, 0, width, height);
    }

    const lines = [];
    const maxLines = 3;
    const parts = flag.split('_');
    const targetLen = Math.ceil(flag.length / maxLines);
    let current = '';
    for (let i = 0; i < parts.length; i++) {
        const next = current ? current + '_' + parts[i] : parts[i];
        if (next.length <= targetLen + 4 && lines.length < maxLines - 1) {
            current = next;
        } else {
            if (current) lines.push(current);
            current = parts[i];
        }
    }
    if (current) lines.push(current);

    const fontSize = 28;
    const lineHeight = 44;
    ctx.font = `bold ${fontSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const centerY = height / 2;
    const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

    lines.forEach((line, i) => {
        const y = startY + (i * lineHeight);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 5;
        ctx.strokeText(line, width / 2, y);

        ctx.fillStyle = '#ffffff';
        ctx.fillText(line, width / 2, y);
    });

    return canvas.toBuffer('image/png');
}

function generateNormalCertificate() {
    const width = 1024;
    const height = 768;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f4eedb';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#1b263b';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    ctx.strokeStyle = '#c5a059';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, width - 64, height - 64);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('*** OFFICIAL EDUTAINMENT ART CERTIFICATE 1996 ***', width / 2, 85);

    ctx.fillStyle = '#475569';
    ctx.font = '16px monospace';
    ctx.fillText('[REDACTED] UNIVERSITY - KARTU TANDA MAHASISWA & ADMISSION', width / 2, 118);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(80, 160, width - 160, 220);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 160, width - 160, 220);

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('STUDENT NAME  : MAU', 110, 210);
    ctx.fillText('STUDENT ID    : 220604104', 110, 245);
    ctx.fillText('FACULTY       : COMPUTER SCIENCE & ESOTERIC TOPOLOGY', 110, 280);
    ctx.fillText('ENROLLMENT    : REGULAR UNDERGRADUATE (SEMESTER 4)', 110, 315);
    ctx.fillText('EXAM STATUS   : PENDING OFFICIAL KTM PRESENTATION', 110, 350);

    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(width - 190, 270, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OFFICIAL', width - 190, 265);
    ctx.fillText('SEAL', width - 190, 282);

    ctx.fillStyle = '#334155';
    ctx.font = '15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('This document certifies that the student above is registered for semester exams.', width / 2, 430);
    ctx.fillText('To unlock administrative exam vaults, academic administrator clearance is strictly required.', width / 2, 460);

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(80, 600, width - 160, 80);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 600, width - 160, 80);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('STATUS: ACCESS RESTRICTED - STUDENT ROLE HAS NO ADMINISTRATIVE PRIVILEGES', width / 2, 645);

    return canvas.toBuffer('image/png');
}

module.exports = {
    generateJumpscareCertificate,
    generateNormalCertificate
};
