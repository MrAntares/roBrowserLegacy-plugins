# KeyToMove plugin
Enables players to move with keyboard, using the arrow keys, W/A/S/D, or both.
- Short press moves the character 1 cell
- Holding key will move the player 3 cells (to reduce latency)
- Movement follows the camera rotation
- Keys are ignored while typing in a text box or while an NPC dialog is open
- W/A/S/D with Ctrl/Alt/Shift are left to shortcuts

## Keys
Set the `keys` parameter in ROConfig:
| `keys` | Moves with |
| --- | --- |
| `'arrows'` (default) | Arrow keys |
| `'wasd'` | W/A/S/D (they only walk while the chat line is closed or unfocused) |
| `'both'` | Arrow keys and W/A/S/D |

```js
plugins: {
    KeyToMove: { path: 'KeyToMove/KeyToMove', pars: { keys: 'wasd' } },
},
```

## Installing
Please use the main [plugin guide](https://github.com/MrAntares/roBrowserLegacy-plugins#readme)
