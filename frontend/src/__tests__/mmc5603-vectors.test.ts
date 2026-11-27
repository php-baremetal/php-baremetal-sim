/**
 * mmc5603-vectors.test.ts (php-baremetal fork)
 *
 * The MMC5603NJ of the tab against the bus vectors it shares with the worker's
 * copy (test/fixtures/i2c-vectors/mmc5603.json, format in the README next to
 * it). The Python twin replays the same file in
 * test/backend/unit/test_i2c_slaves.py, so the two cannot drift.
 *
 * Every vector runs against the part on the bus fabric, and against the
 * model alone under a host that never says where a read begins, in both of the ways a repeated START is delivered.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { PartSimulationRegistry } from '../simulation/parts/PartSimulationRegistry';
import '../simulation/parts/ProtocolParts';
import { MMC5603_DEFAULT_INPUTS, MMC5603_RULES, VirtualMMC5603 } from '../simulation/mmc5603';
import { dispatchSensorUpdate } from '../simulation/SensorUpdateRegistry';
import { SENSOR_CONTROLS } from '../simulation/sensorControlConfig';
import { WORKER_I2C_MODELS, busRegistry } from '../simulation/buses';
import type { I2cControllerPort, I2cTransactionHandler, NetResolver } from '../simulation/buses';
import { i2cSensorAddress } from '../store/useSimulatorStore';
import {
  BUS_FLAVOURS,
  hexText,
  loadBusVectors,
  replayVector,
  type VectorHost,
} from './helpers/busVectors';

const VECTORS = loadBusVectors('mmc5603.json');
const ADDR = parseInt(VECTORS.address, 16);

const BOARD = 'rig-board';
const SDA = 11;
const SCL = 10;
const PART = 'mag';

afterEach(() => {
  busRegistry.clear();
});

/** One board with one I2C controller on SDA 11 / SCL 10, the part wired to it. */
function rig(): { bus: () => I2cTransactionHandler } {
  let handler: I2cTransactionHandler | null = null;
  const port: I2cControllerPort = {
    bus: 'i2c',
    unit: 0,
    name: 'I2C0',
    setTransactionHandler(h) {
      handler = h;
    },
    routing: () => ({ sda: SDA, scl: SCL }),
  };
  const resolver: NetResolver = {
    resolve(ref) {
      if (ref.kind === 'board') return { kind: 'board', boardId: ref.boardId, pin: ref.pin };
      if (ref.componentId !== PART) return { kind: 'floating' };
      if (ref.pinName === 'SDA') return { kind: 'board', boardId: BOARD, pin: SDA };
      if (ref.pinName === 'SCL') return { kind: 'board', boardId: BOARD, pin: SCL };
      return { kind: 'floating' };
    },
    boardKind: () => 'arduino-uno',
    boards: () => [BOARD],
  };
  busRegistry.setResolver(resolver);
  busRegistry.bindEngine(BOARD, {
    pins: { onPinChange: () => () => {}, peekPinState: () => undefined },
    spi: [],
    i2c: [port],
    setResetHandler: () => {},
  });
  return { bus: () => handler! };
}

function attachPart(props: Record<string, unknown> = {}): () => void {
  const element = {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
    ...props,
  } as unknown as HTMLElement;
  const simulator = {
    pinManager: { onPinChange: vi.fn().mockReturnValue(() => {}) },
    setPinState: vi.fn(),
  };
  return PartSimulationRegistry.get('mmc5603')!.attachEvents!(
    element,
    simulator as never,
    () => null,
    PART,
  );
}

/** The part on the rig's bus, as a board whose firmware runs in the tab reaches it. */
function partHost(bus: I2cTransactionHandler, address = ADDR): VectorHost {
  return {
    start: (read) => bus.start(address, read),
    write: (byte) => bus.write(byte),
    read: () => bus.read(),
    stop: () => bus.stop(),
    inputs: (values) => dispatchSensorUpdate(PART, values),
    dump: () => {
      const target = busRegistry.fabric(BOARD).i2cBuses.get(SDA)!.targetsAt(address)[0].target;
      return (target as { dumpRegisters?: () => Uint8Array }).dumpRegisters!();
    },
  };
}

/** The model alone, under a host that never says where a read begins. */
function bareHost(dev: VirtualMMC5603): VectorHost {
  return {
    start: (read) => {
      if (!read) dev.stop();
      return true;
    },
    write: (byte) => dev.writeByte(byte),
    read: () => dev.readByte(),
    stop: () => dev.stop(),
    inputs: (values) => dev.setInputs(values),
    dump: () => dev.dumpRegisters(),
  };
}

const hex = (n: number) => hexText([n]);
const pairs = (o: Record<string, number>) =>
  Object.fromEntries(Object.entries(o).map(([reg, v]) => [hex(Number(reg)), hex(v)]));

describe('mmc5603 — the rules table', () => {
  it('is the table the shared vectors carry', () => {
    expect({
      power_on: pairs(MMC5603_RULES.power_on),
      write_only: MMC5603_RULES.write_only.map(([a, b]) => [hex(a), hex(b)]),
      take_mag: pairs(MMC5603_RULES.take_mag),
      take_temp: pairs(MMC5603_RULES.take_temp),
      cmm_freq_en: pairs(MMC5603_RULES.cmm_freq_en),
      soft_reset: pairs(MMC5603_RULES.soft_reset),
      cmm_en: pairs(MMC5603_RULES.cmm_en),
      mag_done: pairs(MMC5603_RULES.mag_done),
      temp_done: pairs(MMC5603_RULES.temp_done),
      zero: MMC5603_RULES.zero,
      ut_per_count: MMC5603_RULES.ut_per_count,
      temp_c_per_count: MMC5603_RULES.temp_c_per_count,
      temp_min_c: MMC5603_RULES.temp_min_c,
      sample: MMC5603_RULES.sample.map(([a, b]) => [hex(a), hex(b)]),
    }).toEqual(VECTORS.rules);
  });

  it('starts every vector from the values the panel starts from', () => {
    expect(VECTORS.inputs).toEqual(SENSOR_CONTROLS.mmc5603.defaultValues);
    expect(VECTORS.inputs).toEqual(MMC5603_DEFAULT_INPUTS);
    expect(new VirtualMMC5603().getInputs()).toEqual(VECTORS.inputs);
  });

  it('is the format the runner reads', () => {
    expect(VECTORS.format).toBe(1);
    expect(VECTORS.device).toBe('mmc5603');
    expect(VECTORS.vectors.length).toBeGreaterThanOrEqual(16);
  });
});

describe('mmc5603 — shared bus vectors', () => {
  const named = VECTORS.vectors.map((v) => [v.name, v] as const);

  describe.each(BUS_FLAVOURS)('the part on the bus fabric, %s', (flavour) => {
    it.each(named)('%s', (_name, vector) => {
      const { bus } = rig();
      attachPart();
      const host = partHost(bus());
      host.inputs(VECTORS.inputs);
      replayVector(host, vector, flavour);
    });
  });

  describe.each(BUS_FLAVOURS)('the model under a host that does not announce START, %s', (flavour) => {
    it.each(named)('%s', (_name, vector) => {
      const host = bareHost(new VirtualMMC5603());
      host.inputs(VECTORS.inputs);
      replayVector(host, vector, flavour);
    });
  });
});

describe('mmc5603 — the part', () => {
  const read = (bus: I2cTransactionHandler, reg: number, n: number): number[] => {
    bus.start(ADDR, false);
    bus.write(reg);
    bus.start(ADDR, true);
    const out = Array.from({ length: n }, () => bus.read());
    bus.stop();
    return out;
  };
  const write = (bus: I2cTransactionHandler, reg: number, value: number) => {
    bus.start(ADDR, false);
    bus.write(reg);
    bus.write(value);
    bus.stop();
  };

  it("starts from the element's own values, then follows the panel", () => {
    const { bus } = rig();
    attachPart({ magX: '-20', temp: 30 });
    write(bus(), 0x1b, 0x01);
    expect(read(bus(), 0x00, 2)).toEqual([0x7f, 0x38]);
    write(bus(), 0x1b, 0x02);
    expect(read(bus(), 0x09, 1)).toEqual([0x83]);
    dispatchSensorUpdate(PART, { magX: 20 });
    write(bus(), 0x1b, 0x01);
    expect(read(bus(), 0x00, 2)).toEqual([0x80, 0xc8]);
  });

  it('answers nobody at another address', () => {
    const { bus } = rig();
    attachPart();
    expect(bus().start(0x31, false)).toBe(false);
    bus().stop();
  });

  it('is gone from the bus once it is removed', () => {
    const { bus } = rig();
    const off = attachPart();
    off();
    expect(bus().start(ADDR, false)).toBe(false);
    bus().stop();
  });

  it('is a chip the QEMU worker hosts, and its record sits at the address the part answers', () => {
    expect(WORKER_I2C_MODELS.has('mmc5603')).toBe(true);
    expect(i2cSensorAddress('mmc5603', {})).toBe(0x30);
  });
});
