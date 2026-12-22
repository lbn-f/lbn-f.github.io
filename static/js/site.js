/* All values come from the LBN-F manuscript (tables tab_mirror, tab_external, tab_ablation; figures/numbers.json). */
{
  const $ = id => document.getElementById(id);

  // Button group: options = [[label, value], ...]; start = index of the first choice
  const choose = (id, options, start, pick) => {
    const box = $(id);
    box.innerHTML = options.map((o, i) => `<button type="button" id="${id}-${i}">${o[0]}</button>`).join('');
    const buttons = [...box.children];
    const set = n => { buttons.forEach((b, i) => { b.setAttribute('aria-pressed', i === n); b.classList.toggle('on', i === n); }); pick(options[n][1]); };
    buttons.forEach((b, i) => b.addEventListener('click', () => set(i)));
    set(start);
  };

  // Hero: cosine similarity of this slice with its own transformed copy
  // (gray, 32 x 32, centered, unit norm; computed offline from static/images/slice.png)
  choose('flips', [
    ['Unchanged', ['none', 1]],
    ['Mirrored', ['scaleX(-1)', 0.824]],
    ['Rotated 90°', ['rotate(90deg)', 0.641]],
    ['Upside down', ['scaleY(-1)', 0.5754]]
  ], 1, ([transform, sim]) => {
    const caught = sim >= 0.95;
    $('copy').style.transform = transform;
    $('sim').textContent = sim.toFixed(2);
    $('fill').style.width = sim * 100 + '%';
    $('fill').style.background = caught ? '#169a4a' : '#e5534b';
    $('v1').textContent = caught ? 'Caught' : 'Missed';
    $('v1').className = caught ? 'ok' : 'bad';
  });

  // 100 squares, one per percent
  const waffle = (id, direct, mirrored) => {
    $(id).innerHTML = Array.from({ length: 100 }, (_, i) =>
      `<i class="${i < direct ? 'c1' : i < direct + mirrored ? 'c2' : ''}"></i>`).join('');
  };
  waffle('w1', 43, 28);
  waffle('w2', 48, 0);

  // Two-dot rows: [name, filled value, open value or null, class, optional label]
  const dots = (id, rows, lo, hi, digits, head) => {
    const at = v => (v - lo) / (hi - lo) * 100;
    const f = v => v.toFixed(digits);
    $(id).innerHTML = `<div class="dr head"><span></span><span class="dt"></span><span class="v">${head}</span></div>` +
      rows.map(([name, a, b, cls, label]) => {
        const has = b !== null;
        return `<div class="dr ${cls || ''}"><span>${name}</span><span class="dt">` +
          (has ? `<i style="left:${at(Math.min(a, b))}%;width:${Math.abs(at(a) - at(b))}%"></i><b class="o" style="left:${at(b)}%"></b>` : '') +
          `<b style="left:${at(a)}%"></b></span><span class="v">${label || (has ? f(a) + ' → ' + f(b) : f(a))}</span></div>`;
      }).join('') +
      `<div class="dr foot"><span></span><span class="dt"><span>${f(lo)}</span><span>${f((lo + hi) / 2)}</span><span>${f(hi)}</span></span><span class="v"></span></div>`;
  };

  // Leakage: open dot = trained without leaks, filled dot = trained with leaks
  const leak = {
    dice: [[['Exposed slices', 0.849, 0.808, 'hot', '+4.1 points'], ['Other slices', 0.794, 0.792, '', '+0.2 points']], 0.76, 0.88],
    acc: [[['Exposed slices', 0.975, 0.937, 'hot', '+3.7 points'], ['Other slices', 0.973, 0.962, '', '+1.1 points']], 0.92, 1]
  };
  choose('lk', [['Segmentation (Dice)', 'dice'], ['Tumor type (accuracy)', 'acc']], 0, k => {
    dots('leakchart', leak[k][0], leak[k][1], leak[k][2], 2, 'Gain from leaks');
  });

  // Main results: filled = all test slices, open = mirror-free slices
  const res = {
    dice: [[['LBN-F', 0.803, 0.746, 'us'], ['LBN-F-R', 0.792, 0.731, 'us'], ['MobileNetV2-U-Net', 0.773, 0.700], ['Attention U-Net', 0.740, 0.648], ['U-Net', 0.736, 0.642], ['TransUNet-lite', 0.733, 0.643], ['U-Net, same size', 0.717, 0.626], ['YOLO11n-seg', 0.680, 0.618]], 0.6, 0.82],
    acc: [[['LBN-F-R', 0.952, 0.928, 'us'], ['LBN-F', 0.951, 0.931, 'us'], ['MobileNetV2-U-Net', 0.926, 0.899], ['TransUNet-lite', 0.902, 0.866], ['YOLO11n-seg', 0.889, null], ['U-Net', 0.882, 0.849], ['YOLO11n-cls', 0.877, null], ['U-Net, same size', 0.832, 0.791], ['Attention U-Net', 0.821, 0.787]], 0.76, 0.98]
  };
  choose('rs', [['Segmentation (Dice)', 'dice'], ['Tumor type (accuracy)', 'acc']], 0, k =>
    dots('reschart', res[k][0], res[k][1], res[k][2], 3, 'All → mirror-free'));

  // Zero-shot transfer: filled = BRISC, open = BDNeuro-MRI
  dots('extchart', [['LBN-F-R', 0.952, 0.917, 'us'], ['LBN-F', 0.951, 0.916, 'us'], ['MobileNetV2-U-Net', 0.926, 0.842], ['YOLO11n-cls', 0.877, 0.820], ['TransUNet-lite', 0.902, 0.812], ['U-Net', 0.882, 0.774], ['YOLO11n-seg', 0.889, 0.748], ['Attention U-Net', 0.821, 0.737], ['U-Net, same size', 0.832, 0.720]], 0.7, 0.98, 3, 'BRISC → BDNeuro');

  // Ablation: the bars start at 0.85, as stated above the chart
  $('steps').innerHTML = [['Classification only', 0.913], ['Add the segmentation task', 0.942], ['Full LBN-F', 0.951]]
    .map(([t, v]) => `<div style="width:${(v - 0.85) / 0.101 * 100}%"><span>${t}</span><b>${v.toFixed(3)}</b></div>`).join('');

  // Interactive architecture (blocks and widths from Figure 2; module findings from tab_ablation)
  const stages = {
    input: ['Input', 'MRI slice', 'One contrast-enhanced T1-weighted slice goes in.', 'The same slice serves both tasks, so there is no second network to run.'],
    enc: ['Encoder', 'Encoder: shrink the picture, widen the features', 'Each stage halves the resolution and stacks two residual blocks. Most parameters sit in the deep stages, which see the most context.', 'This is where the segmentation task pays off. It shapes these shared features and adds <b>3.9 accuracy points</b> over training on tumor type alone.'],
    csff: ['CSFF-lite', 'CSFF-lite: mix three scales', 'It fuses the three deepest encoder scales with learned weights that sum to one.', '<b>No supported gain.</b> Without it, the Dice score is 0.805, against 0.803 with it.'],
    dec: ['Decoder', 'Decoder: rebuild the full-size picture', 'It mirrors the encoder. Skip connections bring back fine detail, and a feature pyramid gives a first, coarse mask.', 'The coarse mask is trained too, with a weight of 0.4 in the loss.'],
    bafr: ['BAFR+', 'BAFR+: sharpen the edge', 'A gate looks at the predicted contour and at pixels where the mask is unsure, then refines them.', '<b>No supported gain</b> from the module alone (+0.006 Dice). Training on the tumor boundary adds a small supported gain (+0.007).'],
    mask: ['Tumor mask', 'Output 1: where the tumor is', 'The final mask gives each pixel a tumor probability.', 'The mask also feeds the next step, the tumor type.'],
    sgc: ['SGC head', 'SGC head: look where the mask points', 'It pools decoder features under the predicted mask, and joins them with a summary of the deepest encoder stage.', '<b>No supported gain.</b> It scores 0.9 points above a plain pooled head, but the interval includes zero.'],
    type: ['Tumor type', 'Output 2: what the tumor is', 'Four classes: glioma, meningioma, pituitary tumor or no tumor.', 'Tumor presence is one minus the probability of no tumor, so it always agrees with the type.']
  };
  const order = Object.keys(stages);
  const E = [['E1', 16, 44], ['E2', 32, 64], ['E3', 128, 100], ['E4', 256, 132], ['E5', 512, 164]];
  const D = [['D4', 256, 132], ['D3', 128, 100], ['D2', 32, 64], ['D1', 16, 44]];
  const sizes = { E1: 128, E2: 64, E3: 32, E4: 16, E5: 8, D4: 16, D3: 32, D2: 64, D1: 128 };
  const scale = n => sizes[n] === 128 ? '1' : '1/' + 128 / sizes[n];
  const group = (stage, kind, inner, block = '') =>
    `<g role="button" tabindex="0" class="k-${kind}" data-s="${stage}" data-b="${block}" aria-label="${block || stages[stage][0]}">${inner}</g>`;
  const bars = (list, x0, stage, kind) => list.map(([n, ch, h], i) => {
    const x = x0 + i * 66;
    return group(stage, kind, `<rect x="${x}" y="${250 - h}" width="48" height="${h}" rx="4"/><text x="${x + 24}" y="${228 - h}">${n}</text><text class="s" x="${x + 24}" y="${243 - h}">${ch}</text><text class="s" x="${x + 24}" y="268">${scale(n)}</text>`, n);
  }).join('');
  // [d, stages that light it up, class]
  const wires = [
    ['M110 228H148', 'enc'], ['M462 190H508', 'csff'], ['M306 276V304H575V228', 'csff'], ['M372 276V304', 'csff', 'tap'], ['M438 276V304', 'csff', 'tap'],
    ['M640 180H688', 'dec'], ['M240 146V48H846V146', 'dec', 'skip'], ['M174 166V26H912V166', 'dec', 'skip'],
    ['M936 228H1037V168', 'bafr'], ['M1095 128H1128', 'mask'], ['M1180 180V268', 'sgc'], ['M846 276V300H948', 'sgc'], ['M1090 330V363', 'type']
  ];
  $('arch').innerHTML = `<svg viewBox="0 0 1240 424" aria-label="LBN-F network, from MRI slice to tumor mask and tumor type">
    <defs>${['a0', 'a1'].map(id => `<marker id="${id}" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="${id === 'a0' ? 6 : 4.5}" markerHeight="${id === 'a0' ? 6 : 4.5}" orient="auto"><path d="M0 0L8 4L0 8z"/></marker>`).join('')}</defs>
    ${wires.map(([d, st, cls]) => `<path d="${d}" data-w="${st}" class="${cls || ''}"${cls === 'tap' ? ' style="marker-end:none"' : ''}/>`).join('')}
    <text class="s" x="543" y="18">skip connections</text>
    ${group('input', 'i', '<image href="static/images/slice.png" x="10" y="150" width="100" height="100"/><rect x="10" y="150" width="100" height="100"/><text x="60" y="138">MRI slice</text><text class="s" x="60" y="268">128 × 128</text>')}
    ${bars(E, 150, 'enc', 'e')}
    ${group('csff', 'c', '<rect x="510" y="110" width="130" height="116" rx="6"/><text x="575" y="162">CSFF-lite</text><text class="s" x="575" y="184">mixes 3 scales</text>')}
    ${bars(D, 690, 'dec', 'd')}
    ${group('bafr', 'b', '<rect x="980" y="90" width="115" height="76" rx="6"/><text x="1037" y="124">BAFR+</text><text class="s" x="1037" y="145">sharpens edge</text>')}
    ${group('mask', 'i', '<image href="static/images/slice_mask.png" x="1130" y="78" width="100" height="100"/><rect x="1130" y="78" width="100" height="100"/><text x="1180" y="66">Tumor mask</text>')}
    ${group('sgc', 's', '<rect x="950" y="270" width="280" height="60" rx="6"/><text x="1090" y="296">SGC head</text><text class="s" x="1090" y="316">pools features under the mask</text>')}
    ${group('type', 's', '<rect x="950" y="366" width="280" height="50" rx="6"/><text x="1090" y="397">Tumor type (4 classes)</text>')}
  </svg>`;
  $('net-nav').innerHTML = '<button type="button" class="play" id="net-play">Play</button>' +
    order.map(k => `<button type="button" id="net-${k}">${stages[k][0]}</button>`).join('');
  const blocks = [...$('arch').querySelectorAll('g[role=button]')];
  const show = (stage, block) => {
    const [, title, what, found] = stages[stage];
    const at = order.indexOf(stage);
    order.forEach(k => { $('net-' + k).setAttribute('aria-pressed', k === stage); $('net-' + k).classList.toggle('on', k === stage); });
    blocks.forEach(g => {
      g.classList.toggle('on', g.dataset.s === stage && (!block || g.dataset.b === block));
      g.classList.toggle('near', order.indexOf(g.dataset.s) < at || (g.dataset.s === stage && !!block));
    });
    $('arch').querySelectorAll('[data-w]').forEach(p => p.classList.toggle('on', p.dataset.w === stage));
    const all = E.concat(D).find(b => b[0] === block);
    $('net-info').innerHTML = `<div><h3>${title}</h3><p>${what}</p>${all ? `<p class="size">${block}: ${all[1]} channels at ${sizes[block]} × ${sizes[block]}</p>` : ''}</div><div><h3>What we found</h3><p>${found}</p></div>`;
    // On a phone the figure scrolls sideways: bring the active block into view
    const box = $('arch'), g = blocks.find(b => b.classList.contains('on')).getBoundingClientRect(), r = box.getBoundingClientRect();
    if (box.scrollWidth > box.clientWidth) box.scrollLeft += g.left + g.width / 2 - r.left - r.width / 2;
  };
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; $('net-play').textContent = 'Play'; };
  $('net-play').addEventListener('click', () => {
    if (timer) return stop();
    let i = 0;
    show(order[0]);
    $('net-play').textContent = 'Pause';
    timer = setInterval(() => { i += 1; show(order[i]); if (i === order.length - 1) stop(); }, 2600);
  });
  order.forEach(k => $('net-' + k).addEventListener('click', () => { stop(); show(k); }));
  blocks.forEach(g => {
    const go = () => { stop(); show(g.dataset.s, g.dataset.b); };
    g.addEventListener('click', go);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  show('enc');

  $('wr').addEventListener('input', e => $('wipe').style.setProperty('--x', e.target.value + '%'));
}
