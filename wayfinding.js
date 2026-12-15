/* ==========================================================================
   抽屉地图 · Drawer Atlas — 2x High-DPI Wayfinding Snapshot Card Renderer
   ========================================================================== */

window.WAYFINDING_CARD = (() => {
  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function buildCopyText(payload) {
    const { item, room, furniture, drawer } = payload;
    const parts = [
      `📍【${item.name}】位置指路：`,
      `${room.name} → ${furniture.name} → ${drawer.name}`
    ];
    if (item.note) parts.push(`备注：${item.note}`);
    if (item.expiry) parts.push(`效期：${item.expiry}`);
    return parts.join('\n');
  }

  function renderToCanvas(canvas, payload) {
    const { item, room, furniture, drawer } = payload;
    const W = 800;
    const H = 460;
    const dpr = 2;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Warm paper backdrop
    ctx.fillStyle = '#F4EFE6';
    ctx.fillRect(0, 0, W, H);

    // Outer architectural border frame
    ctx.strokeStyle = 'rgba(72, 56, 40, 0.22)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 18, 18, W - 36, H - 36, 14);
    ctx.stroke();

    // Inner elevated card left (text info) & right (schematic cabinet diagram)
    // Header stamp
    ctx.fillStyle = '#C85A32';
    roundRect(ctx, 44, 42, 92, 26, 5);
    ctx.fill();
    ctx.fillStyle = '#FFF9F2';
    ctx.font = '600 12px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.fillText('寻物指路卡', 58, 59);

    ctx.fillStyle = '#7C7062';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    const dateStr = new Date().toISOString().slice(0, 10);
    ctx.fillText(`DRAWER ATLAS · ${dateStr}`, 148, 59);

    // Item Title
    ctx.fillStyle = '#26221E';
    ctx.font = '700 32px "Noto Serif SC", "Songti SC", serif';
    const displayName = item.name.length > 14 ? item.name.slice(0, 14) + '…' : item.name;
    ctx.fillText(displayName, 44, 116);

    // Category & Stock pill
    const stockMap = { ok: '余量正常', low: '余量见底', out: '需补货' };
    const metaLine = `${item.category || '生活备品'}  ·  ${stockMap[item.stock] || '余量正常'}${item.expiry ? `  ·  效期 ${item.expiry}` : ''}`;
    ctx.fillStyle = '#6B6257';
    ctx.font = '500 14px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.fillText(metaLine, 44, 145);

    // Divider
    ctx.strokeStyle = 'rgba(72, 56, 40, 0.14)';
    ctx.beginPath();
    ctx.moveTo(44, 168);
    ctx.lineTo(440, 168);
    ctx.stroke();

    // Step-by-step Wayfinding Path
    const steps = [
      { label: '所在房间', val: room.name },
      { label: '目标家具', val: furniture.name },
      { label: '拉开位置', val: drawer.name, highlight: true }
    ];

    steps.forEach((st, idx) => {
      const y = 198 + idx * 58;
      ctx.fillStyle = st.highlight ? 'rgba(200, 90, 50, 0.13)' : '#FAF6EE';
      ctx.strokeStyle = st.highlight ? '#C85A32' : 'rgba(72, 56, 40, 0.18)';
      ctx.lineWidth = st.highlight ? 1.8 : 1;
      roundRect(ctx, 44, y - 16, 396, 46, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.highlight ? '#C85A32' : '#7C7062';
      ctx.font = '600 12px "Plus Jakarta Sans", "PingFang SC", sans-serif';
      ctx.fillText(`${idx + 1}. ${st.label}`, 58, y + 12);

      ctx.fillStyle = st.highlight ? '#C85A32' : '#26221E';
      ctx.font = '700 16px "Plus Jakarta Sans", "PingFang SC", sans-serif';
      const v = st.val.length > 17 ? st.val.slice(0, 17) + '…' : st.val;
      ctx.fillText(v, 148, y + 12);
    });

    // Note footer
    if (item.note) {
      ctx.fillStyle = '#5B5248';
      ctx.font = '500 13px "Plus Jakarta Sans", "PingFang SC", sans-serif';
      const noteText = `备注：${item.note.length > 26 ? item.note.slice(0, 26) + '…' : item.note}`;
      ctx.fillText(noteText, 44, 394);
    } else {
      ctx.fillStyle = '#8B8073';
      ctx.font = '400 12px "Plus Jakarta Sans", "PingFang SC", sans-serif';
      ctx.fillText('按图示拉开对应高亮抽屉即可找到', 44, 394);
    }

    // Right Column: Schematic Cabinet Elevation Diagram with Target Drawer Pulled Out!
    const cabX = 482;
    const cabY = 66;
    const cabW = 268;
    const cabH = 332;

    // Soft studio mat behind cabinet
    ctx.fillStyle = '#EBE3D5';
    roundRect(ctx, cabX - 12, cabY - 14, cabW + 24, cabH + 34, 12);
    ctx.fill();

    // Cabinet Body
    const finishColors = {
      oak: { top: '#D8C09A', body: '#E7D7BC', face: '#F2E7D3', trim: '#987B56' },
      walnut: { top: '#A98B6F', body: '#C6AF97', face: '#D9C6B0', trim: '#6E533B' },
      sage: { top: '#B6C4BA', body: '#CCD6CE', face: '#DEE6E0', trim: '#6B7D72' },
      ivory: { top: '#DFD9CE', body: '#ECE7DE', face: '#F7F4EE', trim: '#C05543' },
      kraft: { top: '#CFAF82', body: '#DEC39C', face: '#EAD4B4', trim: '#8B6D45' }
    };
    const pal = finishColors[furniture.finish] || finishColors.oak;

    const drawers = furniture.drawers || [];
    const count = Math.max(1, drawers.length);
    const isGrid = furniture.layout === 'grid' && count >= 2;

    // Cabinet Outer Frame
    ctx.fillStyle = pal.body;
    ctx.strokeStyle = 'rgba(60, 46, 32, 0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, cabX + 12, cabY + 18, cabW - 24, cabH - 36, 10);
    ctx.fill();
    ctx.stroke();

    // Top cornice
    ctx.fillStyle = pal.top;
    roundRect(ctx, cabX + 10, cabY + 14, cabW - 20, 12, 4);
    ctx.fill();
    ctx.stroke();

    // Cabinet Title Label
    ctx.fillStyle = '#4B4137';
    ctx.font = '600 12px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    const fTitle = furniture.name.length > 14 ? furniture.name.slice(0, 14) + '…' : furniture.name;
    ctx.fillText(fTitle, cabX + cabW / 2, cabY + 46);

    // Draw each drawer/cubby slot
    const innerX = cabX + 26;
    const innerY = cabY + 58;
    const innerW = cabW - 52;
    const innerH = cabH - 96;

    drawers.forEach((d, i) => {
      const isTarget = d.id === drawer.id;
      let dx, dy, dw, dh;
      if (isGrid) {
        const cols = 2;
        const rows = Math.ceil(count / 2);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const gap = 8;
        dw = (innerW - gap) / 2;
        dh = (innerH - gap * (rows - 1)) / rows;
        dx = innerX + col * (dw + gap);
        dy = innerY + row * (dh + gap);
      } else {
        const gap = 8;
        dw = innerW;
        dh = Math.min(72, (innerH - gap * (count - 1)) / count);
        dx = innerX;
        dy = innerY + i * (dh + gap);
      }

      if (isTarget) {
        // Offset & glow to look physically pulled open!
        dx -= 5;
        dy += 3;
        ctx.fillStyle = '#FFF9F2';
        ctx.strokeStyle = '#C85A32';
        ctx.lineWidth = 2.6;
      } else {
        ctx.fillStyle = pal.face;
        ctx.strokeStyle = 'rgba(60, 46, 32, 0.25)';
        ctx.lineWidth = 1.2;
      }

      roundRect(ctx, dx, dy, dw, dh, 6);
      ctx.fill();
      ctx.stroke();

      // Handle pull bar
      ctx.fillStyle = isTarget ? '#C85A32' : pal.trim;
      roundRect(ctx, dx + dw / 2 - 14, dy + 10, 28, 5, 2.5);
      ctx.fill();

      // Drawer Label inside diagram
      ctx.fillStyle = isTarget ? '#C85A32' : '#5F5449';
      ctx.font = isTarget
        ? '700 12px "Plus Jakarta Sans", "PingFang SC", sans-serif'
        : '500 11px "Plus Jakarta Sans", "PingFang SC", sans-serif';
      const dLabel = d.name.length > (isGrid ? 6 : 13) ? d.name.slice(0, isGrid ? 6 : 13) + '…' : d.name;
      ctx.fillText(isTarget ? `★ ${dLabel}` : dLabel, dx + dw / 2, dy + dh / 2 + 10);
    });

    // Cabinet Feet
    ctx.fillStyle = pal.trim;
    roundRect(ctx, cabX + 28, cabY + cabH - 18, 22, 6, 2);
    ctx.fill();
    roundRect(ctx, cabX + cabW - 50, cabY + cabH - 18, 22, 6, 2);
    ctx.fill();

    ctx.textAlign = 'left';
  }

  return {
    buildCopyText,
    renderToCanvas
  };
})();
