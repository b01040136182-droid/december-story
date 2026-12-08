export class InputManager {
  constructor() {
    this.held = {
      up: false,
      down: false,
      left: false,
      right: false,
      action: false
    };
    this.justPressedMap = {
      up: false,
      down: false,
      left: false,
      right: false,
      action: false
    };

    this.bindTouchControls();
    this.bindKeyboard();
  }

  setState(key, isDown) {
    if (isDown && !this.held[key]) {
      this.justPressedMap[key] = true;
    }
    this.held[key] = isDown;
  }

  bindTouchControls() {
    const dpadButtons = document.querySelectorAll('.dpad-btn');
    dpadButtons.forEach((btn) => {
      const dir = btn.dataset.dir;
      const press = (e) => {
        e.preventDefault();
        btn.classList.add('active');
        this.setState(dir, true);
      };
      const release = (e) => {
        e.preventDefault();
        btn.classList.remove('active');
        this.setState(dir, false);
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });

    const actionBtn = document.getElementById('btn-action');
    if (actionBtn) {
      const press = (e) => {
        e.preventDefault();
        actionBtn.classList.add('active');
        this.setState('action', true);
      };
      const release = (e) => {
        e.preventDefault();
        actionBtn.classList.remove('active');
        this.setState('action', false);
      };
      actionBtn.addEventListener('pointerdown', press);
      actionBtn.addEventListener('pointerup', release);
      actionBtn.addEventListener('pointercancel', release);
      actionBtn.addEventListener('pointerleave', release);
    }
  }

  bindKeyboard() {
    const keyMap = {
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      Space: 'action',
      Enter: 'action',
      KeyZ: 'action'
    };

    window.addEventListener('keydown', (e) => {
      const mapped = keyMap[e.code];
      if (mapped) {
        e.preventDefault();
        this.setState(mapped, true);
      }
    });

    window.addEventListener('keyup', (e) => {
      const mapped = keyMap[e.code];
      if (mapped) {
        e.preventDefault();
        this.setState(mapped, false);
      }
    });
  }

  isHeld(key) {
    return Boolean(this.held[key]);
  }

  justPressed(key) {
    return Boolean(this.justPressedMap[key]);
  }

  endFrame() {
    for (const k of Object.keys(this.justPressedMap)) {
      this.justPressedMap[k] = false;
    }
  }
}
