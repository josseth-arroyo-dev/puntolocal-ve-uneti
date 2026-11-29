import { afterEach, describe, expect, it, vi } from 'vitest';
import { exchangeRateRepository } from '../../repositories/exchangeRate.repository';
import { exchangeRateSyncService } from '../../services/exchangeRateSync.service';
import { ExchangeRateRecord } from '../../types/domain';

function makeRate(overrides: Partial<ExchangeRateRecord> = {}): ExchangeRateRecord {
  return {
    id: 1,
    tasa_bs_por_usd: 45.5,
    fuente: 'BCV_MANUAL',
    origen_tipo: 'MANUAL',
    fecha_referencia: '2026-11-29',
    fecha_hoy_ve: '2026-11-29',
    esta_desactualizada: false,
    vigente: true,
    user_id: 1,
    usuario_nombre: 'Administrador General',
    usuario_username: 'admin',
    created_at: new Date('2026-11-29T12:00:00-04:00'),
    ...overrides,
  };
}

describe('exchangeRateSync.service (Unit — mock fetch + tolerancia offline)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sincroniza correctamente una nueva tasa vigente desde la API externa', async () => {
    const now = new Date('2026-11-29T10:00:00-04:00');
    vi.spyOn(exchangeRateRepository, 'findCurrent').mockResolvedValue(
      makeRate({ tasa_bs_por_usd: 45.5, fecha_referencia: '2026-11-28', esta_desactualizada: true }),
    );
    const createdRate = makeRate({
      id: 2,
      tasa_bs_por_usd: 48.1235,
      fuente: 'BCV_API',
      origen_tipo: 'EXTERNA',
      fecha_referencia: '2026-11-29',
      fecha_hoy_ve: '2026-11-29',
      esta_desactualizada: false,
      user_id: null,
    });
    const createSpy = vi
      .spyOn(exchangeRateRepository, 'createAndSetCurrent')
      .mockResolvedValue(createdRate);

    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        promedio: 48.12346,
        fechaActualizacion: '2026-11-29T09:00:00-04:00',
      }),
    }) as unknown as typeof fetch;

    const result = await exchangeRateSyncService.syncFromExternalApi({
      triggeredByUserId: null,
      now,
      fetchImpl: fakeFetch,
    });

    expect(result.actualizada).toBe(true);
    expect(result.advertencia_desactualizada).toBe(false);
    expect(result.fuente_api_fecha).toBe('2026-11-29');
    expect(result.tasa_vigente?.fuente).toBe('BCV_API');
    expect(result.tasa_vigente?.origen_tipo).toBe('EXTERNA');
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tasaBsPorUsd: 48.1235,
        fuente: 'BCV_API',
        fechaReferencia: '2026-11-29',
        userId: null,
      }),
    );
  });

  it('marca esta_desactualizada y advertencia_desactualizada = true si fechaActualizacion es anterior a hoy VE', async () => {
    const now = new Date('2026-11-29T10:00:00-04:00');
    vi.spyOn(exchangeRateRepository, 'findCurrent').mockResolvedValue(
      makeRate({
        tasa_bs_por_usd: 45.0,
        fuente: 'BCV_API',
        origen_tipo: 'EXTERNA',
        fecha_referencia: '2026-11-26',
        esta_desactualizada: true,
      }),
    );
    vi.spyOn(exchangeRateRepository, 'createAndSetCurrent').mockResolvedValue(
      makeRate({
        id: 3,
        tasa_bs_por_usd: 47.25,
        fuente: 'BCV_API',
        origen_tipo: 'EXTERNA',
        fecha_referencia: '2026-11-27',
        fecha_hoy_ve: '2026-11-29',
        esta_desactualizada: true,
      }),
    );

    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        promedio: 47.25,
        fechaActualizacion: '2026-11-27T00:00:00-04:00',
      }),
    }) as unknown as typeof fetch;

    const result = await exchangeRateSyncService.syncFromExternalApi({
      now,
      fetchImpl: fakeFetch,
    });

    expect(result.actualizada).toBe(true);
    expect(result.fuente_api_fecha).toBe('2026-11-27');
    expect(result.advertencia_desactualizada).toBe(true);
    expect(result.tasa_vigente?.esta_desactualizada).toBe(true);
  });

  it('protege una tasa BCV_MANUAL registrada hoy si la API devuelve una fecha anterior', async () => {
    const now = new Date('2026-11-29T11:00:00-04:00');
    const manualToday = makeRate({
      tasa_bs_por_usd: 52.0,
      fuente: 'BCV_MANUAL',
      origen_tipo: 'MANUAL',
      fecha_referencia: '2026-11-29',
      fecha_hoy_ve: '2026-11-29',
      esta_desactualizada: false,
    });
    vi.spyOn(exchangeRateRepository, 'findCurrent').mockResolvedValue(manualToday);
    const createSpy = vi.spyOn(exchangeRateRepository, 'createAndSetCurrent');

    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        promedio: 47.9,
        fechaActualizacion: '2026-11-27T00:00:00-04:00',
      }),
    }) as unknown as typeof fetch;

    const result = await exchangeRateSyncService.syncFromExternalApi({
      now,
      fetchImpl: fakeFetch,
    });

    expect(result.actualizada).toBe(false);
    expect(result.advertencia_desactualizada).toBe(true);
    expect(result.tasa_vigente?.tasa_bs_por_usd).toBe(52.0);
    expect(result.tasa_vigente?.fuente).toBe('BCV_MANUAL');
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('no inserta duplicados si la API devuelve el mismo valor y misma fecha que la tasa vigente', async () => {
    const now = new Date('2026-11-29T13:00:00-04:00');
    const current = makeRate({
      tasa_bs_por_usd: 49.5,
      fuente: 'BCV_API',
      origen_tipo: 'EXTERNA',
      fecha_referencia: '2026-11-29',
      fecha_hoy_ve: '2026-11-29',
      esta_desactualizada: false,
    });
    vi.spyOn(exchangeRateRepository, 'findCurrent').mockResolvedValue(current);
    const createSpy = vi.spyOn(exchangeRateRepository, 'createAndSetCurrent');

    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        promedio: 49.5,
        fechaActualizacion: '2026-11-29T09:00:00-04:00',
      }),
    }) as unknown as typeof fetch;

    const result = await exchangeRateSyncService.syncFromExternalApi({
      now,
      fetchImpl: fakeFetch,
    });

    expect(result.actualizada).toBe(false);
    expect(result.advertencia_desactualizada).toBe(false);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('tolera fallos de red o timeout sin lanzar excepción y conserva la última tasa local', async () => {
    const now = new Date('2026-11-29T14:00:00-04:00');
    const savedLocal = makeRate({ tasa_bs_por_usd: 46.25 });
    vi.spyOn(exchangeRateRepository, 'findCurrent').mockResolvedValue(savedLocal);
    const createSpy = vi.spyOn(exchangeRateRepository, 'createAndSetCurrent');

    const failingFetch = vi
      .fn()
      .mockRejectedValue(new Error('getaddrinfo ENOTFOUND ve.dolarapi.com')) as unknown as typeof fetch;

    const result = await exchangeRateSyncService.syncFromExternalApi({
      now,
      fetchImpl: failingFetch,
    });

    expect(result.actualizada).toBe(false);
    expect(result.fuente_api_fecha).toBeNull();
    expect(result.tasa_vigente?.tasa_bs_por_usd).toBe(46.25);
    expect(createSpy).not.toHaveBeenCalled();
  });
});
