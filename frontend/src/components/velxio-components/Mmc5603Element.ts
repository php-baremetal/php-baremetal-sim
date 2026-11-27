/**
 * Mmc5603Element.ts — `<velxio-mmc5603>` MMC5603NJ magnetometer breakout
 * (php-baremetal fork).
 *
 * Drawn here: a small breakout with the 0.8 x 0.8 mm WLP package, its axis
 * marks, and a left-edge 0.1" header VCC / GND / SCL / SDA. The I2C behaviour
 * is VirtualMMC5603 (simulation/mmc5603.ts), attached by the `mmc5603` entry
 * of simulation/parts/ProtocolParts.ts; on a board in a QEMU worker the
 * worker's twin answers (MMC5603Slave).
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

class Mmc5603Element extends HTMLElement {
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
        .sub { font: 600 5.5px monospace; fill: #bfe3d0; }
        .axis { font: 700 6px monospace; fill: #ffffff; }
      </style>
      <svg width="${BODY_W}" height="${BODY_H}" xmlns="http://www.w3.org/2000/svg">
        <!-- Green PCB -->
        <rect x=".5" y=".5" width="${BODY_W - 1}" height="${BODY_H - 1}" rx="6"
              fill="#1F5E45" stroke="#BE9B72" />
        <g fill="#123A2A" stroke="#BE9B72" stroke-width="0.6">
          <circle cx="${BODY_W - 9}" cy="9" r="3.6" />
          <circle cx="${BODY_W - 9}" cy="${BODY_H - 9}" r="3.6" />
        </g>
        ${pins}

        <!-- WLP package, with its two decoupling caps -->
        <rect x="56" y="28" width="12" height="12" rx="1" fill="#2a2a2a" stroke="#777" stroke-width="0.6" />
        <circle cx="58.5" cy="30.5" r="0.9" fill="#9a9a9a" />
        <rect x="47" y="30" width="4" height="7" fill="#c9a36a" stroke="#8a6d3b" stroke-width="0.4" />
        <rect x="47" y="31.8" width="4" height="3.4" fill="#d9d2c4" />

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

        <text x="40" y="66" class="name">MMC5603</text>
        <text x="40" y="74" class="sub">3-AXIS MAG · I²C 0x30</text>
      </svg>`;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('velxio-mmc5603')) {
  customElements.define('velxio-mmc5603', Mmc5603Element);
}
