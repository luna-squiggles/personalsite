// A panel for adjusting how strongly each layer of the page's texture shows,
// for local previews only: index.html loads it on localhost with ?tune (see
// README.md). Changes are kept in this browser; "Copy settings" puts them on
// the clipboard. To make them real, copy the numbers into style.css. The
// weave itself is made by texture/bake.py.
(function () {
    // what the live site uses now
    const DEFAULTS = {
        slubOpacity: 0.12, slubBlend: 'color-burn',
        mottleOpacity: 0.2, mottleBlend: 'multiply',
        fibreOpacity: 0.2, fibreBlend: 'multiply',
    };
    const STORE = 'layerTune';
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { saved = {}; }
    const settings = Object.assign({}, DEFAULTS, saved);

    const layers = {};
    for (const name of ['slub', 'mottle', 'fibre']) layers[name] = document.querySelector('.cloth-layer--' + name);
    function apply(changes) {
        Object.assign(settings, changes || {});
        for (const name of Object.keys(layers)) {
            layers[name].style.opacity = settings[name + 'Opacity'];
            layers[name].style.mixBlendMode = settings[name + 'Blend'];
        }
    }
    const C = { settings, defaults: DEFAULTS, apply };
    const BLENDS = ['normal', 'multiply', 'soft-light', 'overlay', 'darken', 'color-burn', 'hard-light', 'screen'];
    const CONTROLS = [
        ['Layers'],
        ['slubOpacity', 'range', 0, 1, 0.01, 'slub strength'],
        ['slubBlend', 'blend', null, null, null, 'slub blend'],
        ['mottleOpacity', 'range', 0, 1, 0.01, 'blotch strength'],
        ['mottleBlend', 'blend', null, null, null, 'blotch blend'],
        ['fibreOpacity', 'range', 0, 1, 0.01, 'fibre strength'],
        ['fibreBlend', 'blend', null, null, null, 'fibre blend'],
    ];

    const style = document.createElement('style');
    style.textContent = `
        .tune { position: fixed; z-index: 10; right: 12px; top: 12px; bottom: 12px; width: 300px;
            display: flex; flex-direction: column; background: #fffdf9; color: #323031;
            border: 1px solid rgba(50,48,49,.18); border-radius: 10px; box-shadow: 0 8px 30px rgba(50,48,49,.14);
            font: 12px/1.35 "IBM Plex Mono", ui-monospace, monospace; pointer-events: auto; }
        .tune[data-closed] { bottom: auto; }
        .tune[data-closed] .tune-body, .tune[data-closed] .tune-foot { display: none; }
        .tune-head { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; cursor: pointer; user-select: none; }
        .tune-head b { font-weight: 600; }
        .tune-body { overflow: auto; padding: 0 12px 8px; flex: 1; }
        .tune h4 { margin: 14px 0 6px; font-size: 12px; font-weight: 600; }
        .tune label { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; margin: 0 0 8px; align-items: center; }
        .tune label output { font-variant-numeric: tabular-nums; }
        .tune input[type=range] { grid-column: 1 / -1; width: 100%; accent-color: #323031; margin: 0; }
        .tune select, .tune input[type=number] { font: inherit; padding: 2px 4px; }
        .tune input[type=color] { width: 40px; height: 22px; padding: 0; border: 1px solid rgba(50,48,49,.3); background: none; }
        .tune-seed { display: flex; gap: 6px; }
        .tune-seed input { width: 70px; }
        .tune-foot { display: flex; gap: 6px; padding: 10px 12px; border-top: 1px solid rgba(50,48,49,.12); }
        .tune button { font: inherit; padding: 5px 9px; border: 1px solid rgba(50,48,49,.3); border-radius: 6px; background: #fff; color: inherit; cursor: pointer; }
        .tune button:hover { background: #f3eee6; }
        @media (max-width: 600px) { .tune { left: 8px; right: 8px; width: auto; top: auto; max-height: 55svh; } }
    `;
    document.head.append(style);

    const panel = document.createElement('div');
    panel.className = 'tune';
    panel.innerHTML = '<div class="tune-head"><b>Cloth</b><span>hide</span></div><div class="tune-body"></div>' +
        '<div class="tune-foot"><button data-act="copy">Copy settings</button><button data-act="reset">Reset</button></div>';
    const body = panel.querySelector('.tune-body');

    const fmt = (v) => (typeof v === 'number' ? +v.toFixed(3) : v);
    const save = () => {
        try { localStorage.setItem(STORE, JSON.stringify(C.settings)); } catch (e) { /* private mode */ }
    };

    function change(key, value) {
        C.apply({ [key]: value });
        save();
    }

    const inputs = {};
    for (const [key, type, a, b, step, name] of CONTROLS) {
        if (!type) {
            const h = document.createElement('h4');
            h.textContent = key;
            body.append(h);
            continue;
        }
        const label = document.createElement('label');
        const title = document.createElement('span');
        title.textContent = name || key;
        label.append(title);
        let input;
        if (type === 'range') {
            const out = document.createElement('output');
            input = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step });
            input.value = C.settings[key];
            out.textContent = fmt(C.settings[key]);
            input.addEventListener('input', () => { out.textContent = fmt(+input.value); change(key, +input.value); });
            input._out = out;
            label.append(out, input);
        } else if (type === 'blend') {
            input = document.createElement('select');
            for (const o of BLENDS) input.append(new Option(o, o));
            input.value = C.settings[key];
            input.addEventListener('change', () => change(key, input.value));
            label.append(input);
        }
        inputs[key] = input;
        body.append(label);
    }

    panel.querySelector('.tune-head').addEventListener('click', () => {
        const closed = panel.toggleAttribute('data-closed');
        panel.querySelector('.tune-head span').textContent = closed ? 'show' : 'hide';
    });

    panel.querySelector('.tune-foot').addEventListener('click', async (e) => {
        const act = e.target.dataset.act;
        if (act === 'copy') {
            const text = JSON.stringify(C.settings, null, 2);
            try {
                await navigator.clipboard.writeText(text);
                e.target.textContent = 'Copied';
            } catch (err) {
                window.prompt('Copy these settings:', text);
            }
            setTimeout(() => { e.target.textContent = 'Copy settings'; }, 1500);
        } else if (act === 'reset') {
            Object.assign(C.settings, C.defaults);
            try { localStorage.removeItem(STORE); } catch (err) { /* ignore */ }
            for (const [key, input] of Object.entries(inputs)) {
                input.value = C.settings[key];
                if (input._out) input._out.textContent = fmt(C.settings[key]);
            }
            C.apply();
        }
    });

    document.body.append(panel);
    apply();
})();
