const SIMPLE_KEYS = new Set(["wheelUp", "wheelDown", "cursor", "modLoaded"]);

const toInt = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : fallback;
};
const toBoolInt = (v) => (v ? 1 : 0);

function buildKeyAction(obj) {
    if (!obj || typeof obj.key !== "string") {
        throw new Error("KeyAction requires a string 'key' property.");
    }
    const key = obj.key;
    const keyDown = ("keyDown" in obj) ? !!obj.keyDown : true;
    const group = ("group" in obj) ? toInt(obj.group, 0) : 0;

    return `inf_inp:1 ${key} ${toBoolInt(keyDown)} ${group}`;
}

function buildSimpleKeyAction(obj) {
    if (!obj || typeof obj.key !== "string") {
        throw new Error("SimpleKeyAction requires a string 'key' property.");
    }
    const key = obj.key;
    if (!SIMPLE_KEYS.has(key)) {
        throw new Error(`SimpleKeyAction rejected: '${key}' is not a simple key (allowed: ${Array.from(SIMPLE_KEYS).join(", ")})`);
    }
    const group = ("group" in obj) ? toInt(obj.group, 0) : 0;
    return `inf_inp:2 ${key} ${group}`;
}

function buildClickAction(obj) {
    if (!obj || !("collisionBlockId" in obj)) {
        throw new Error("ClickAction requires at least 'collisionBlockId'.");
    }
    const collisionBlockId = toInt(obj.collisionBlockId, 0);
    const groupIdCursorEnter = ("groupIdCursorEnter" in obj) ? toInt(obj.groupIdCursorEnter, 0) : 0;
    const groupIdCursorExit = ("groupIdCursorExit" in obj) ? toInt(obj.groupIdCursorExit, 0) : 0;
    const groupIdCursorDown = ("groupIdCursorDown" in obj) ? toInt(obj.groupIdCursorDown, 0) : 0;
    const groupIdCursorUp = ("groupIdCursorUp" in obj) ? toInt(obj.groupIdCursorUp, 0) : 0;
    const stealTouches = ("stealTouches" in obj) ? !!obj.stealTouches : false;
    const allowStealFrom = ("allowStealFrom" in obj) ? !!obj.allowStealFrom : false;

    return `inf_inp:3 ${collisionBlockId} ${groupIdCursorEnter} ${groupIdCursorExit} ${groupIdCursorDown} ${groupIdCursorUp} ${toBoolInt(stealTouches)} ${toBoolInt(allowStealFrom)}`;
}

function formatInfInp(obj) {
    if (!obj || typeof obj !== "object") {
        throw new Error("formatInfInp expects an object.");
    }

    const forcedType = typeof obj.type === "string" ? obj.type.toLowerCase() : null;

    if (forcedType === "click") return buildClickAction(obj);
    if (forcedType === "simple") return buildSimpleKeyAction(obj);
    if (forcedType === "key") return buildKeyAction(obj);

    if ("collisionBlockId" in obj) return buildClickAction(obj);

    if (typeof obj.key === "string") {
        if (SIMPLE_KEYS.has(obj.key)) {
            if ("keyDown" in obj) {
                return buildKeyAction(obj);
            }
            return buildSimpleKeyAction(obj);
        }
        return buildKeyAction(obj);
    }

    throw new Error("idiot imo");
}

let key = (keyval, lower = true) => {
    let enableEvent = counter();
    if (lower) keyval = keyval.toLowerCase();
    return {
        event: (trig_func) => {
            if (Context.current == "global") {
                trigger(
                    formatInfInp({ key: keyval, group: trig_func.value }).to_obj().obj_props
                ).add();
                return;
            }
            enableEvent.set(1);
            let check = trigger_function(() => {
                compare(enableEvent, EQ, 1, trig_func);
            });
            trigger(
                formatInfInp({ key: keyval, group: check.value }).to_obj().obj_props
            ).add();
        }
    };
}
let INPUT_MOD_LOADED = counter();
let INPUT_MOD_LOADED_PC = counter();
let INPUT_MOD_LOADED_MOBILE = counter();

trigger(
    formatInfInp({ key: 'modLoaded', group: trigger_function(() => INPUT_MOD_LOADED.set(1)).value }
    ).to_obj().obj_props).add();
trigger(
    formatInfInp({ key: 'modLoadedPC', group: trigger_function(() => INPUT_MOD_LOADED_PC.set(1)).value }
    ).to_obj().obj_props).add();
trigger(
    formatInfInp({ key: 'modLoadedMobile', group: trigger_function(() => INPUT_MOD_LOADED_MOBILE.set(1)).value }
    ).to_obj().obj_props).add();

let left_click = () => key('leftMouse', false);
let right_click = () => key('rightMouse', false);
let middle_click = () => key('middleMouse', false);
let button_4_click = () => key('mouse4', false);
let scroll_up = () => key('wheelUp', false);
let scroll_down = () => key('wheelDown', false);
let lock_to_mouse = (inpgroup) => {
    trigger(
        formatInfInp({ key: 'cursor', group: inpgroup.value }).to_obj().obj_props
    ).add();
}

function parseShortcut(shortcutString) {
    if (typeof shortcutString !== 'string') return [];

    const ALIASES = {
        'ctrl': 'leftCtrl',
        'control': 'leftCtrl',
        'cmd': 'leftCtrl',
        'command': 'leftCtrl',
        'alt': 'leftAlt',
        'option': 'leftAlt',
        'shift': 'leftShift',
        'enter': 'enter',
        'return': 'enter',
        'space': 'space',
        'spacebar': 'space'
    };

    const splitRegex = /\s*(?:\uFF0B|\+|,|\/|\band\b|\bplus\b)\s*/i;

    const cleaned = shortcutString
        .trim()
        .replace(/^[\(\["']+|[\)\]"']+$/g, '')
        .replace(/\uFF0B/g, '+');

    if (cleaned.length === 0) return [];

    const rawTokens = cleaned.split(splitRegex).filter(Boolean);

    function normalizeToken(tok) {
        if (!tok) return null;
        let token = tok.trim().toLowerCase();

        if (/^[0-9]$/.test(token)) return token;
        if (/^[a-z]$/.test(token)) return token.toLowerCase();

        const fMatch = token.match(/^f([1-9][0-9]?)$/i);
        if (fMatch) {
            return 'F' + fMatch[1];
        }

        if (ALIASES[token]) return ALIASES[token];

        if (/^[\+\-\=\[\]\;\'\,\.\/\\`~!@#\$%\^&\*\(\)]$/.test(tok)) {
            return tok.trim();
        }
        if (/^\d+$/.test(token)) return token;

        const camel = token.replace(/(?:^|[^a-z0-9])([a-z0-9])/gi, (m, c) => c.toUpperCase());
        return camel;
    }

    const mapped = rawTokens.map(t => {
        const n = normalizeToken(t);
        return n == null ? null : n;
    }).filter(Boolean);

    let result = mapped;

    return result;
}

let shortcut = (keys) => {
    return {
        event: (trig_func) => {
            let parsed = parseShortcut(keys);
            let allCounts = [];
            let current = counter();
            parsed.forEach((val) => {
                let newc = counter();
                allCounts.push(newc);
                trigger(
                    formatInfInp({
                        key: val, group: trigger_function(() => {
                            current.add(1);
                        }).value
                    }).to_obj().obj_props
                ).add();
                trigger(
                    formatInfInp({
                        key: val, group: trigger_function(() => {
                            current.subtract(1);
                        }).value,
                        keyDown: false
                    }).to_obj().obj_props
                ).add();
            });
            on(count(current.item, parsed.length, true), trig_func);
        }
    }
}

// wrapper around mouse events
let button = (props) => {
    let newb = unknown_b();
    let bgroup = unknown_g();
    newb.collision_block(props.x, props.y)
        .with(obj_props.SCALE_X, props?.scale_x || props?.scale || 1)
        .with(obj_props.SCALE_Y, props?.scale_y || props?.scale || 1)
        .with(obj_props.GROUPS, bgroup)
        .add();

    let created = {
        object: bgroup,
        listen: () => {
            if (created.onclick) {
                let down = counter();
                if (!created.onmousedown) {
                    created.onmousedown = trigger_function(() => {
                        down.set(1);
                    });
                } else {
                    $.extend_trigger_func(created.onmousedown, () => {
                        down.set(1);
                    });
                }
                if (!created.onmouseup) {
                    created.onmouseup = trigger_function(() => {
                        compare(down, EQ, 1, created.onclick);
                        down.set(0);
                    });
                } else {
                    $.extend_trigger_func(created.onmousedown, () => {
                        compare(down, EQ, 1, created.onclick);
                        down.set(0);
                    });
                }
                if (!created.onexit) {
                    created.onexit = trigger_function(() => {
                        down.set(0);
                    });
                } else {
                    $.extend_trigger_func(created.onmousedown, () => {
                        down.set(0);
                    });
                }
            }
            trigger(
                formatInfInp({
                    collisionBlockId: newb.value,
                    groupIdCursorEnter: created.onenter?.value,
                    groupIdCursorExit: created.onexit?.value,
                    groupIdCursorDown: created.onmousedown?.value,
                    groupIdCursorUp: created.onmouseup?.value,
                }).to_obj().obj_props
            ).add();
        }
    }

    return created;
};

extract({ 
    INPUT_MOD_LOADED, INPUT_MOD_LOADED_PC, INPUT_MOD_LOADED_MOBILE, // input mod counters
    key, left_click, right_click, middle_click, button_4_click, scroll_up, scroll_down,
    lock_to_mouse, 
    shortcut, button // extra abstractions
});