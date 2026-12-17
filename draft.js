// Build an Anime Character: local two-player draft. Self-contained, does not touch game.js.
(function () {
    // Leave empty to auto-detect the CSV that game.js loads, or set it, e.g. 'characters.csv'
    const CSV_URL = '';
    const CATEGORIES = ['Strength', 'Speed', 'Abilities', 'IQ', 'Durability'];
    const FALLBACK_IMG = 'Scoutdle.jpeg';

    const root = document.getElementById('draft-root');
    let pool = [];
    let state;

    const style = document.createElement('style');
    style.textContent = `
        .nav-buttons { flex-wrap: wrap; justify-content: center; }
        #draft-root { width: 100%; box-sizing: border-box; text-align: center; }
        .draft-status { font-weight: bold; color: var(--yellow, #e5c453); margin-bottom: 10px; }
        .draft-card { background: var(--card-bg, #1e1e1e); border: 1px solid #333; border-radius: 15px; padding: 14px; margin-bottom: 12px; }
        .draft-card img { width: 110px; height: 140px; object-fit: cover; border-radius: 10px; }
        .draft-boards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .draft-board { min-width: 0; }
        .draft-board h3 { margin: 4px 0 8px; font-size: 1rem; }
        .draft-slot { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 62px; box-sizing: border-box;
            margin-bottom: 8px; padding: 6px; border-radius: 10px; border: 2px dashed #444; background: var(--card-bg, #1e1e1e);
            color: #fff; font: inherit; text-align: left; }
        .draft-slot img { width: 40px; height: 50px; object-fit: cover; border-radius: 6px; flex: none; }
        .draft-slot div { min-width: 0; overflow-wrap: anywhere; }
        .draft-slot small { display: block; color: #aaa; font-size: 0.7rem; }
        .draft-slot b { font-size: 0.8rem; }
        .draft-slot.open { border-color: var(--green, #4caf50); cursor: pointer; }
        .draft-slot.filled { border-style: solid; }
        .draft-turn h3 { color: var(--green, #4caf50); }
    `;
    document.head.appendChild(style);

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function button(label, onClick) {
        const b = el('button', 'menu-btn', label);
        b.style.cssText = 'background: var(--green); color: #000;';
        b.onclick = onClick;
        return b;
    }

    function portrait(character) {
        const img = el('img');
        img.alt = character.name;
        img.onerror = () => { img.onerror = null; img.src = FALLBACK_IMG; };
        img.src = character.id ? `character_images/${encodeURIComponent(character.id)}.jpg` : FALLBACK_IMG;
        return img;
    }

    function newGame() {
        state = { turn: 0, current: null, used: new Set(), boards: [{}, {}], winner: null };
        render();
    }

    function roll() {
        const left = pool.filter(c => !state.used.has(c.key));
        state.current = left[Math.floor(Math.random() * left.length)];
        state.used.add(state.current.key);
        render();
    }

    function place(category) {
        state.boards[state.turn][category] = state.current;
        state.current = null;
        state.turn = 1 - state.turn;
        render();
    }

    function isComplete() {
        return state.boards.every(b => CATEGORIES.every(c => b[c]));
    }

    function renderBoard(player) {
        const active = !isComplete() && state.turn === player;
        const board = el('div', 'draft-board' + (active ? ' draft-turn' : ''));
        board.appendChild(el('h3', '', `Player ${player + 1}`));
        CATEGORIES.forEach(category => {
            const pick = state.boards[player][category];
            const open = active && state.current && !pick;
            const slot = el('button', 'draft-slot' + (pick ? ' filled' : '') + (open ? ' open' : ''));
            slot.disabled = !open;
            if (open) slot.onclick = () => place(category);
            const info = el('div');
            info.appendChild(el('small', '', category));
            info.appendChild(el('b', '', pick ? pick.name : (open ? 'Place here' : 'Empty')));
            if (pick) {
                slot.appendChild(portrait(pick));
                info.appendChild(el('small', '', pick.series));
            }
            slot.appendChild(info);
            board.appendChild(slot);
        });
        return board;
    }

    function render() {
        root.replaceChildren();
        const card = el('div', 'draft-card');

        if (isComplete()) {
            if (state.winner === null) {
                card.appendChild(el('div', 'draft-status', 'All 10 picked! Discuss, then choose the winner.'));
                ['Player 1 wins', 'Player 2 wins', "It's a tie"].forEach((label, i) =>
                    card.appendChild(button(label, () => { state.winner = i; render(); })));
            } else {
                card.appendChild(el('div', 'draft-status',
                    state.winner === 2 ? "It's a tie!" : `🏆 Player ${state.winner + 1} wins!`));
                card.appendChild(button('Play again', newGame));
            }
        } else if (state.current) {
            card.appendChild(el('div', 'draft-status', `Player ${state.turn + 1}: tap a category for this character`));
            card.appendChild(portrait(state.current));
            card.appendChild(el('h3', '', state.current.name));
            card.appendChild(el('div', '', state.current.series));
        } else {
            card.appendChild(el('div', 'draft-status', `Player ${state.turn + 1}'s turn`));
            card.appendChild(button('🎲 Randomize character', roll));
        }

        const boards = el('div', 'draft-boards');
        boards.append(renderBoard(0), renderBoard(1));
        root.append(card, boards);

        if (!isComplete()) {
            const restart = button('Restart draft', () => { if (confirm('Restart the draft?')) newGame(); });
            restart.style.cssText = 'background: #333; color: #fff;';
            root.appendChild(restart);
        }
    }

    function toCharacters(rows) {
        if (!rows.length) return [];
        const headers = Object.keys(rows[0]);
        const find = (...patterns) => {
            for (const p of patterns) {
                const hit = headers.find(h => p.test(h.trim()));
                if (hit) return hit;
            }
        };
        const nameCol = find(/^(character[ _]?name|character|name)$/i, /name/i);
        const seriesCol = find(/^(series|anime)$/i, /series|anime/i);
        const idCol = find(/^mal[ _]?id$/i, /mal.*id/i, /^id$/i);
        if (!nameCol) return [];
        const seen = new Set();
        const list = [];
        rows.forEach(row => {
            const name = (row[nameCol] || '').trim();
            const series = seriesCol ? (row[seriesCol] || '').trim() : '';
            const key = name + '|' + series;
            if (!name || seen.has(key)) return;
            seen.add(key);
            list.push({ key, name, series, id: idCol ? (row[idCol] || '').trim() : '' });
        });
        return list;
    }

    function useParsed(results) {
        const list = toCharacters(results.data);
        if (list.length < 10) return showFilePicker();
        pool = list;
        newGame();
    }

    function parse(source, extra) {
        Papa.parse(source, { header: true, skipEmptyLines: true, complete: useParsed, error: showFilePicker, ...extra });
    }

    function showFilePicker() {
        root.replaceChildren();
        const card = el('div', 'draft-card');
        card.appendChild(el('div', 'draft-status', "Couldn't load your spreadsheet automatically. Pick the CSV file:"));
        const input = el('input');
        input.type = 'file';
        input.accept = '.csv';
        input.onchange = () => input.files[0] && parse(input.files[0]);
        card.appendChild(input);
        root.appendChild(card);
    }

    async function findCsvUrl() {
        if (CSV_URL) return CSV_URL;
        const code = await (await fetch('game.js')).text();
        const match = code.match(/(['"`])([^'"`\n]*(?:\.csv|(?:output|format|out:)=?csv)[^'"`\n]*)\1/i);
        return match && match[2];
    }

    root.textContent = 'Loading characters...';
    findCsvUrl()
        .then(url => url ? parse(url, { download: true }) : showFilePicker())
        .catch(showFilePicker);
})();
