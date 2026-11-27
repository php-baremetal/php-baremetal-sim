/**
 * mmc5603.ts — the MEMSIC MMC5603NJ three-axis magnetometer (php-baremetal fork).
 *
 * The tab's model of the chip, the twin of MMC5603Slave in
 * backend/app/services/esp32_i2c_slaves.py (which answers a board running in
 * a QEMU worker, such as the ESP32-S3 of the php-baremetal examples). Both
 * replay test/fixtures/i2c-vectors/mmc5603.json and export the same rules
 * table, which the parity gates hold to that file.
 *
 * What a driver can tell apart from the chip (MMC5603NJ datasheet, rev B):
 *  - Product ID (0x39) is 0x10, at the fixed address 0x30;
 *  - the pointer counts up through every read and write burst;
 *  - each axis is a 20-bit unsigned count offset by 524288, 0.00625 uT a
 *    count: bits 19-4 in Xout0/Xout1, bits 3-0 in the high nibble of Xout2;
 *  - Take_meas_M measures once and the outputs hold; in continuous mode
 *    (Cmm_en, with an ODR and Cmm_freq_en) a burst is answered from one
 *    sample, taken when the read begins;
 *  - Take_meas_T measures the temperature, outside continuous mode only;
 *  - ODR and the control registers take a write and read 0; Sw_reset is the
 *    power-on reset.
 * The panel's values (uT, deg C) are the world around the chip and survive
 * the reset.
 */
import type { I2CDevice } from './I2CBusManager';

export const MMC5603_RULES = {
  power_on: { 0x18: 0x10, 0x39: 0x10 },
  write_only: [[0x1a, 0x20]] as const,
  take_mag: { 0x1b: 0x01 },
  take_temp: { 0x1b: 0x02 },
  cmm_freq_en: { 0x1b: 0x80 },
  soft_reset: { 0x1c: 0x80 },
  cmm_en: { 0x1d: 0x10 },
  mag_done: { 0x18: 0x40 },
  temp_done: { 0x18: 0x80 },
  zero: 524288,
  ut_per_count: 0.00625,
  temp_c_per_count: 0.8,
  temp_min_c: -75,
  sample: [[0x00, 0x09]] as const,
};

/** The panel's values, under the names the sensor record carries. */
export const MMC5603_INPUT_KEYS = ['magX', 'magY', 'magZ', 'temp'] as const;
export type Mmc5603Inputs = Record<(typeof MMC5603_INPUT_KEYS)[number], number>;

/** Where the panel starts: flat, x pointing north (sensorControlConfig, mmc5603). */
export const MMC5603_DEFAULT_INPUTS: Mmc5603Inputs = { magX: 20, magY: 0, magZ: -40, temp: 24 };

const STATUS = 0x18;
const ODR = 0x1a;
const CTRL0 = 0x1b;
const CTRL1 = 0x1c;
const CTRL2 = 0x1d;
const TOUT = 0x09;
const [WO_FIRST, WO_LAST] = MMC5603_RULES.write_only[0];
const TAKE_M = MMC5603_RULES.take_mag[CTRL0];
const TAKE_T = MMC5603_RULES.take_temp[CTRL0];
const FREQ_EN = MMC5603_RULES.cmm_freq_en[CTRL0];
const SW_RESET = MMC5603_RULES.soft_reset[CTRL1];
const CMM_EN = MMC5603_RULES.cmm_en[CTRL2];
const M_DONE = MMC5603_RULES.mag_done[STATUS];
const T_DONE = MMC5603_RULES.temp_done[STATUS];

/** A field in counts, offset and saturated to 20 bits (half a count up, as the twin). */
function counts(value: number): number {
  const n = Math.floor(value / MMC5603_RULES.ut_per_count + 0.5) + MMC5603_RULES.zero;
  return Math.max(0, Math.min(0xfffff, n));
}

function tout(value: number): number {
  const n = Math.floor((value - MMC5603_RULES.temp_min_c) / MMC5603_RULES.temp_c_per_count + 0.5);
  return Math.max(0, Math.min(0xff, n));
}

export class VirtualMMC5603 implements I2CDevice {
  readonly address = 0x30;
  private readonly regs = new Uint8Array(256);
  private ptr = 0;
  private firstByte = true;
  private latchDue = true;
  private odr = 0;
  private ctrl2 = 0;
  private period = false;
  private inputs: Mmc5603Inputs = { ...MMC5603_DEFAULT_INPUTS };

  constructor() {
    this.powerOn();
  }

  /** The panel moved: only the finite values it names change, and no register until the chip measures. */
  setInputs(values: Record<string, unknown>): void {
    for (const key of MMC5603_INPUT_KEYS) {
      if (!(key in values)) continue;
      const raw = values[key];
      const n = typeof raw === 'string' ? parseFloat(raw) : raw;
      if (typeof n === 'number' && Number.isFinite(n)) this.inputs[key] = n;
    }
  }

  getInputs(): Mmc5603Inputs {
    return { ...this.inputs };
  }

  private powerOn(): void {
    this.regs.fill(0);
    for (const [reg, value] of Object.entries(MMC5603_RULES.power_on)) this.regs[Number(reg)] = value;
    this.odr = 0;
    this.ctrl2 = 0;
    this.period = false;
  }

  private continuous(): boolean {
    return (this.ctrl2 & CMM_EN) !== 0 && this.odr !== 0 && this.period;
  }

  private measureInto(regs: Uint8Array): void {
    const axes = [this.inputs.magX, this.inputs.magY, this.inputs.magZ];
    axes.forEach((value, i) => {
      const n = counts(value);
      regs[2 * i] = (n >> 12) & 0xff;
      regs[2 * i + 1] = (n >> 4) & 0xff;
      regs[6 + i] = (n & 0x0f) << 4;
    });
    regs[STATUS] |= M_DONE;
  }

  private latch(): void {
    if (this.continuous()) this.measureInto(this.regs);
    this.latchDue = false;
  }

  private write(reg: number, data: number): void {
    if (reg === ODR) {
      this.odr = data;
    } else if (reg === CTRL0) {
      if (data & FREQ_EN) this.period = this.odr !== 0;
      if (data & TAKE_M) this.measureInto(this.regs);
      if (data & TAKE_T && !this.continuous()) {
        this.regs[TOUT] = tout(this.inputs.temp);
        this.regs[STATUS] |= T_DONE;
      }
    } else if (reg === CTRL1) {
      if (data & SW_RESET) this.powerOn();
    } else if (reg === CTRL2) {
      this.ctrl2 = data;
    }
    // The self-test thresholds and the read-only registers keep nothing a driver could read back.
  }

  start(read: boolean): void {
    this.firstByte = true;
    if (read) this.latch();
  }

  writeByte(value: number): boolean {
    this.latchDue = true;
    if (this.firstByte) {
      this.ptr = value & 0xff;
      this.firstByte = false;
      return true;
    }
    this.write(this.ptr, value & 0xff);
    this.ptr = (this.ptr + 1) & 0xff;
    return true;
  }

  readByte(): number {
    if (this.latchDue) this.latch();
    const reg = this.ptr;
    const value = reg >= WO_FIRST && reg <= WO_LAST ? 0 : this.regs[reg];
    this.ptr = (this.ptr + 1) & 0xff;
    return value;
  }

  stop(): void {
    this.firstByte = true;
    this.latchDue = true;
  }

  /** The registers as a read beginning now would find them. */
  dumpRegisters(): Uint8Array {
    const out = new Uint8Array(this.regs);
    if (this.continuous()) this.measureInto(out);
    return out;
  }
}
