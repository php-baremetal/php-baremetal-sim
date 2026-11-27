/**
 * Qmi8658Element.ts — `<velxio-qmi8658>` QMI8658 six-axis IMU breakout
 * (php-baremetal fork).
 *
 * Drawn here: a small breakout with the 2.5 x 3 mm LGA-14 package, its axis
 * marks, and a left-edge 0.1" header VCC / GND / SCL / SDA. The I2C behaviour
 * is VirtualQMI8658 (simulation/qmi8658.ts), attached by the `qmi8658` entry
 * of simulation/parts/ProtocolParts.ts; on a board in a QEMU worker the
 * worker's twin answers (QMI8658Slave).
 *
 * Per CLAUDE.md §6a this MUST be a real Web Component: the wire system reads
 * `pinInfo` from the DOM node to put wire ends on the pin tips.
 */

const BODY_W = 104;
const BODY_H = 80;

const PIN_X = 9;
const PIN_SPACING = 18;
const PIN_Y0 = 13;
const PIN_NAMES = ['VCC', 'GND', 'SCL', 'SDA'] as const;
const PIN_RING = ['#C08540', '#B4AEAB', '#009E9B', '#007ADB'];

function signalsFor(name: string) {
  if (name === 'GND') return [{ type: 'power', signal: 'GND' }];
  if (name === 'VCC') return [{ type: 'power', signal: 'VCC' }];
  if (name === 'SDA') return [{ type: 'i2c', signal: 'SDA' }];
  if (name === 'SCL') return [{ type: 'i2c', signal: 'SCL' }];
  return [];
}

class Qmi8658Element extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    this.render();
  }

  /** The wire system reads this from the DOM: do NOT memoize. */
  get pinInfo() {
    return PIN_NAMES.map((name, i) => ({
      name,
      x: PIN_X,
      y: PIN_Y0 + i * PIN_SPACING,
      number: i + 1,
      signals: signalsFor(name),
    }));
  }

  private render(): void {
    if (!this.shadowRoot) return;
    const pins = PIN_NAMES.map((name, i) => {
      const y = PIN_Y0 + i * PIN_SPACING;
      return `
        <circle cx="${PIN_X}" cy="${y}" r="5.2" fill="#E5C07B" stroke="${PIN_RING[i]}" stroke-width="2" />
        <circle cx="${PIN_X}" cy="${y}" r="2.2" fill="#1d1d1d" />
        <text x="${PIN_X + 10}" y="${y + 2.6}" class="lbl">${name}</text>`;
    }).join('');
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: inline-block; line-height: 0; }
        svg { display: block; user-select: none; -webkit-user-select: none; }
        .lbl { font: 600 7px monospace; fill: #f2f2f2; }
        .name { font: 700 8px monospace; fill: #ffffff; letter-spacing: 0.5px; }
        .sub { font: 600 5.5px monospace; fill: #d8c8f0; }
        .axis { font: 700 6px monospace; fill: #ffffff; }
      </style>
      <svg width="${BODY_W}" height="${BODY_H}" xmlns="http://www.w3.org/2000/svg">
        <!-- Purple PCB -->
        <rect x=".5" y=".5" width="${BODY_W - 1}" height="${BODY_H - 1}" rx="6"
              fill="#4B2A7B" stroke="#BE9B72" />
        <g fill="#2C1748" stroke="#BE9B72" stroke-width="0.6">
          <circle cx="${BODY_W - 9}" cy="9" r="3.6" />
          <circle cx="${BODY_W - 9}" cy="${BODY_H - 9}" r="3.6" />
        </g>
        ${pins}

        <!-- LGA-14 package -->
        <rect x="52" y="22" width="22" height="26" rx="1.5" fill="#1E1E1E" stroke="#555" stroke-width="0.6" />
        <circle cx="55.5" cy="25.5" r="1.1" fill="#9a9a9a" />
        <text x="63" y="37" text-anchor="middle" class="sub" fill="#bbb">8658</text>

        <!-- Axis marks, as printed on IMU breakouts -->
        <g stroke="#ffffff" stroke-width="1" fill="none">
          <line x1="80" y1="44" x2="94" y2="44" />
          <polyline points="91,41.5 94,44 91,46.5" />
          <line x1="80" y1="44" x2="80" y2="30" />
          <polyline points="77.5,33 80,30 82.5,33" />
        </g>
        <circle cx="80" cy="44" r="1.6" fill="#ffffff" />
        <text x="96" y="46" class="axis">X</text>
        <text x="77.5" y="27.5" class="axis">Y</text>

        <text x="40" y="66" class="name">QMI8658</text>
        <text x="40" y="74" class="sub">6-AXIS IMU · I²C 0x6B</text>
      </svg>`;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('velxio-qmi8658')) {
  customElements.define('velxio-qmi8658', Qmi8658Element);
}
