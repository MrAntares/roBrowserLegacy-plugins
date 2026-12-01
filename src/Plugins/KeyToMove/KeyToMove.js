/**
 * KeyToMove Plugin
 *
 * Enables the player to control the character movement with the arrow keys
 * (default), with W/A/S/D, or with both.
 *
 * Usage in ROConfig:
 *   KeyToMove: 'KeyToMove/KeyToMove'                                     // arrows
 *   KeyToMove: { path: 'KeyToMove/KeyToMove', pars: { keys: 'wasd' } }   // W/A/S/D
 *   KeyToMove: { path: 'KeyToMove/KeyToMove', pars: { keys: 'both' } }   // arrows and W/A/S/D
 *
 * This file is a plugin for ROBrowser, (http://www.robrowser.com/).
 *
 * @author Antares
 * Based on Vincent Thibault's gist: https://gist.github.com/vthibault/9d5c08c111db2eabfc37
 */

// Dependencies
import glMatrix  from 'Vendors/gl-matrix.js';
import Session   from 'Engine/SessionStorage.js';
import Network   from 'Network/NetworkManager.js';
import PACKET    from 'Network/PacketStructure.js';
import Camera    from 'Renderer/Camera.js';
import KEYS	     from 'Controls/KeyEventHandler.js';

const vec2      = glMatrix.vec2;
const mat2      = glMatrix.mat2;

// Object to initialize
let direction = vec2.create();
let rotate    = mat2.create();

//Configure keys here
const ARROW_KEYS = {
	[KEYS.RIGHT]: 'RIGHT',
	[KEYS.LEFT]:  'LEFT',
	[KEYS.UP]:    'UP',
	[KEYS.DOWN]:  'DOWN'
};

const WASD_KEYS = {
	[KEYS.D]: 'RIGHT',
	[KEYS.A]: 'LEFT',
	[KEYS.W]: 'UP',
	[KEYS.S]: 'DOWN'
};

//Key code -> direction, set in Init() from the "keys" parameter
let MOVE = { ...ARROW_KEYS };

//Multiple keys held
let KeyEvent = {};

//Memory
let targetPos = [0, 0];
let keysDownTimeout = null;

//---- Now the job ----
// The UI lives in shadow roots: document.activeElement is the window's host, look inside it
function isTyping() {
	let el = document.activeElement;
	while (el && el.shadowRoot && el.shadowRoot.activeElement) {
		el = el.shadowRoot.activeElement;
	}
	return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

function processKeyDownEvent( event ) {
	if (MOVE[event.which]) {
		
		// Skip if typing
		if (isTyping()) {
			return true;
		}
		
		// Letters with a modifier are shortcuts (Ctrl+A, Alt+S...), not steps
		if (WASD_KEYS[event.which] && (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)) {
			return true;
		}
		
		// Skip if dialog is active //TODO: Expand with more to skip when active
		if (document.getElementById('NpcMenu') || document.getElementById('NpcBox')) {
			return true;
		}
		
		if(Session.Playing && Session.Entity){
			let gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
			if(!(Array.from(gamepads).some(
				gp => gp?.buttons?.slice(12, 16).some(b => b.pressed)))){
					event.stopImmediatePropagation();
					KeyEvent[MOVE[event.which]] = { pressed: true, continuous: event.repeat };
					processKeysDown();
					return false;
			}
		}
		
		// Skip
		return true;
	}
	
	// Skip
	return true;
}

function processKeyUpEvent( event ) {
	if (MOVE[event.which]) {
		delete KeyEvent[MOVE[event.which]];
	}
}

function processKeysDown(){
	clearTimeout(keysDownTimeout);
	
	if(Session.Entity && Object.keys(KeyEvent).length > 0){

		direction[0] = 0;
		direction[1] = 0;
		
		// Get direction from keyboard
		if( KeyEvent.RIGHT && KeyEvent.RIGHT.pressed ) direction[0] += ( KeyEvent.RIGHT.continuous ? 3 : 1 );
		if( KeyEvent.LEFT && KeyEvent.LEFT.pressed ) direction[0] -= ( KeyEvent.LEFT.continuous ? 3 : 1 );

		if( KeyEvent.UP && KeyEvent.UP.pressed ) direction[1] += ( KeyEvent.UP.continuous ? 3 : 1 );
		if( KeyEvent.DOWN && KeyEvent.DOWN.pressed ) direction[1] -= ( KeyEvent.DOWN.continuous ? 3 : 1 );

		// Initialize matrix, based on Camera direction
		mat2.identity(rotate);
		mat2.rotate(rotate, rotate, -Camera.direction * 45 / 180 * Math.PI);

		// Apply matrix to vector
		vec2.transformMat2( direction, direction, rotate);
		
		let newPos = [
				Math.round(Session.Entity.position[0] + direction[0]),
				Math.round(Session.Entity.position[1] + direction[1])
			];
		
		//Create move packed and add direction to current position then send packet but only when not already moving there
		if( targetPos[0] !== newPos[0] || targetPos[1] !== newPos[1] ){
			targetPos[0] = newPos[0];
			targetPos[1] = newPos[1];
			let pkt     = new PACKET.CZ.REQUEST_MOVE();
			pkt.dest[0] = newPos[0];
			pkt.dest[1] = newPos[1];
			Network.sendPacket(pkt);
		}
		
		keysDownTimeout = setTimeout(processKeysDown, 100);
	}
}

export default function Init(pars){
	const keys = String((pars && pars.keys) || 'arrows').toLowerCase();
	
	if (keys === 'wasd') {
		MOVE = { ...WASD_KEYS };
	} else if (keys === 'both') {
		MOVE = { ...ARROW_KEYS, ...WASD_KEYS };
	} else {
		MOVE = { ...ARROW_KEYS };
	}
	
	window.addEventListener('keydown', processKeyDownEvent);
	window.addEventListener('keyup', processKeyUpEvent);
	
	// The keyup goes to another window when focus is lost: let every key go
	window.addEventListener('blur', function(){
			KeyEvent = {};
	});
	
	//Return true to signal successful initialization
	return true;
}
