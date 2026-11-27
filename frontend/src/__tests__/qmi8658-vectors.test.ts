/**
 * qmi8658-vectors.test.ts (php-baremetal fork)
 *
 * The QMI8658 of the tab against the bus vectors it shares with the worker's
 * copy (test/fixtures/i2c-vectors/qmi8658.json, format in the README next to
 * it). The Python twin replays the same file in
 * test/backend/unit/test_i2c_slaves.py, so the two cannot drift.
 *
 * Every vector runs against the part on the bus fabric, at both addresses
 * SA0 selects, and against the model alone under a host that never says
 * where a read begins, in both of the ways a repeated START is delivered.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { PartSimulationRegistry } from '../simulation/parts/PartSimulationRegistry';
import '../simulation/parts/ProtocolParts';
import { QMI8658_DEFAULT_INPUTS, QMI8658_RULES, VirtualQMI8658 } from '../simulation/qmi8658';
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

const VECTORS = loadBusVectors('qmi8658.json');
const ADDR = parseInt(VECTORS.address, 16);

const BOARD = 'rig-board';
const SDA = 11;
const SCL = 10;
const PART = 'imu';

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
  return PartSimulationRegistry.get('qmi8658')!.attachEvents!(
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
function bareHost(dev: VirtualQMI8658): VectorHost {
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

describe('qmi8658 — the rules table', () => {
  it('is the table the shared vectors carry', () => {
    expect({
      power_on: pairs(QMI8658_RULES.power_on),
      writable: QMI8658_RULES.writable.map(([a, b]) => [hex(a), hex(b)]),
      reset: pairs(QMI8658_RULES.reset),
      auto_increment: pairs(QMI8658_RULES.auto_increment),
      big_endian: pairs(QMI8658_RULES.big_endian),
      accel_enable: pairs(QMI8658_RULES.accel_enable),
      gyro_enable: pairs(QMI8658_RULES.gyro_enable),
      data_ready: pairs(QMI8658_RULES.data_ready),
      accel_range: pairs(QMI8658_RULES.accel_range),
      gyro_range: pairs(QMI8658_RULES.gyro_range),
      accel_lsb_per_g: QMI8658_RULES.accel_lsb_per_g,
      gyro_lsb_per_dps: QMI8658_RULES.gyro_lsb_per_dps,
      temp_lsb_per_c: QMI8658_RULES.temp_lsb_per_c,
      sample: QMI8658_RULES.sample.map(([a, b]) => [hex(a), hex(b)]),
    }).toEqual(VECTORS.rules);
  });

  it('starts every vector from the values the panel starts from', () => {
    expect(VECTORS.inputs).toEqual(SENSOR_CONTROLS.qmi8658.defaultValues);
    expect(VECTORS.inputs).toEqual(QMI8658_DEFAULT_INPUTS);
    expect(new VirtualQMI8658().getInputs()).toEqual(VECTORS.inputs);
  });

  it('is the format the runner reads', () => {
    expect(VECTORS.format).toBe(1);
    expect(VECTORS.device).toBe('qmi8658');
    expect(VECTORS.vectors.length).toBeGreaterThanOrEqual(16);
  });
});

describe('qmi8658 — shared bus vectors', () => {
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

  describe.each(BUS_FLAVOURS)('the part at 0x6A, SA0 low, %s', (flavour) => {
    it.each(named)('%s', (_name, vector) => {
      const { bus } = rig();
      attachPart({ address: '0x6A' });
      const host = partHost(bus(), 0x6a);
      host.inputs(VECTORS.inputs);
      replayVector(host, vector, flavour);
    });
  });

  describe.each(BUS_FLAVOURS)('the model under a host that does not announce START, %s', (flavour) => {
    it.each(named)('%s', (_name, vector) => {
      const host = bareHost(new VirtualQMI8658(ADDR));
      host.inputs(VECTORS.inputs);
      replayVector(host, vector, flavour);
    });
  });
});

describe('qmi8658 — the part', () => {
  const read = (bus: I2cTransactionHandler, reg: number, n: number, address = ADDR): number[] => {
    bus.start(address, false);
    bus.write(reg);
    bus.start(address, true);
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
    attachPart({ accelX: '0.5', temp: 30 });
    write(bus(), 0x02, 0x40);
    write(bus(), 0x08, 0x01);
    expect(read(bus(), 0x33, 4)).toEqual([0x00, 0x1e, 0x00, 0x20]);
    dispatchSensorUpdate(PART, { accelX: -0.25 });
    expect(read(bus(), 0x35, 2)).toEqual([0x00, 0xf0]);
  });

  it('answers nobody at the other address', () => {
    const { bus } = rig();
    attachPart();
    expect(bus().start(0x6a, false)).toBe(false);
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
    expect(WORKER_I2C_MODELS.has('qmi8658')).toBe(true);
    expect(i2cSensorAddress('qmi8658', {})).toBe(0x6b);
    expect(i2cSensorAddress('qmi8658', { address: '0x6A' })).toBe(0x6a);
    expect(i2cSensorAddress('qmi8658', { address: '0x50' })).toBe(0x6b);
  });
});
