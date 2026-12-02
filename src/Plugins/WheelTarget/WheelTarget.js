/**
 * WheelTarget Plugin
 *
 * The mouse wheel over the map moves the attack target through the monsters
 * around the player, nearest first (wheel down = next, wheel up = previous).
 * The attack goes through Entity.onFocus(), the same path as a click on the
 * monster. Ctrl + wheel keeps zooming the camera, and the wheel still changes
 * the skill level while a skill is being aimed.
 *
 * Usage in ROConfig:
 *   WheelTarget: 'WheelTarget/WheelTarget'
 *   WheelTarget: { path: 'WheelTarget/WheelTarget', pars: { range: 15 } }   // range in cells
 *
 * This file is a plugin for ROBrowser, (http://www.robrowser.com/).
 *
 * @author KevRojo
 */

// Dependencies
import Session       from 'Engine/SessionStorage.js';
import EntityManager from 'Renderer/EntityManager.js';
import Renderer      from 'Renderer/Renderer.js';
import Mouse         from 'Controls/MouseEventHandler.js';

/**
 * Monsters further than this (in cells) are not candidates
 */
let RANGE = 15;

/**
 * Touchpads send many wheel events for one swipe
 */
const WHEEL_DELAY = 150;

let _lastWheel = 0;

/**
 * Next target in a list ordered nearest first.
 * Without a current target in the list, the nearest one is picked.
 *
 * @param {Array<number>} gids candidate GIDs, nearest first
 * @param {number|null} currentGID
 * @param {number} step 1 next, -1 previous
 * @return {number|null}
 */
export function getCycledTarget(gids, currentGID, step) {
	const count = gids.length;
	if (!count) {
		return null;
	}

	const index = gids.indexOf(currentGID);
	if (index < 0) {
		return gids[0];
	}

	return gids[(((index + (step < 0 ? -1 : 1)) % count) + count) % count];
}

/**
 * Monsters around the player, nearest first
 *
 * @param {Entity} player
 * @return {Array<number>} GIDs
 */
function getCandidates(player) {
	const Entity = player.constructor;
	const x = player.position[0];
	const y = player.position[1];
	const list = [];

	EntityManager.forEach(entity => {
		if (entity.objecttype !== Entity.TYPE_MOB || entity.action === entity.ACTION.DIE || entity.remove_tick !== 0) {
			return;
		}

		const dx = entity.position[0] - x;
		const dy = entity.position[1] - y;
		const distance = dx * dx + dy * dy;

		if (distance <= RANGE * RANGE) {
			list.push({ gid: entity.GID, distance: distance });
		}
	});

	list.sort((a, b) => a.distance - b.distance || a.gid - b.gid);

	return list.map(item => item.gid);
}

/**
 * Target and attack the next monster
 *
 * @param {number} step 1 for the next one, -1 for the previous one
 */
function cycle(step) {
	const player = Session.Entity;
	if (!player) {
		return;
	}

	const focus = EntityManager.getFocusEntity();
	const gid = getCycledTarget(getCandidates(player), focus ? focus.GID : null, step);
	const target = gid === null ? null : EntityManager.get(gid);

	if (!target) {
		return;
	}

	// Only candidate already targeted: attack again, as a new click does
	if (target === focus) {
		target.onFocus();
		return;
	}

	if (focus) {
		focus.onFocusEnd();
		EntityManager.setFocusEntity(null);
	}

	Session.moveAction = null;
	Session.autoFollow = false;

	target.onFocus();
	EntityManager.setFocusEntity(target);
}

/**
 * Wheel event, caught before the map's own handler (camera zoom)
 *
 * @param {WheelEvent} event
 */
function onWheel(event) {
	if (event.target !== Renderer.canvas) {
		return;
	}

	// Leave to the core: skill level while aiming, Ctrl/Shift/Alt + wheel,
	// touch targeting (it only marks monsters), and no character in game
	if (Mouse.state === Mouse.MOUSE_STATE.USESKILL || event.ctrlKey || event.shiftKey || event.altKey || !Session.Entity || Session.TouchTargeting) {
		return;
	}

	// The wheel is ours: the camera does not zoom
	event.preventDefault();
	event.stopPropagation();

	const now = Date.now();
	if (!event.deltaY || now - _lastWheel < WHEEL_DELAY) {
		return;
	}
	_lastWheel = now;

	cycle(event.deltaY > 0 ? 1 : -1);
}

export default function Init(pars) {
	const range = Number(pars && pars.range);
	if (range > 0) {
		RANGE = range;
	}

	// Capture phase on window runs before the canvas listener of MapControl
	window.addEventListener('wheel', onWheel, { capture: true, passive: false });

	//Return true to signal successful initialization
	return true;
}
