import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { FirmwareResource } from '~/types/api'
import { PARTITION_NAMES, type FirmwareManifest } from '~/types/manifest'
import { setGlobalI18n } from '~/utils/i18n'
import { useFirmwareStore } from './firmwareStore'

vi.hoisted(() => {
  (globalThis as any).window = { location: { host: 'localhost:3000', protocol: 'https:' } }
})

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

beforeEach(() => {
  setActivePinia(createPinia())
  setGlobalI18n({ t: (key: string) => key })
  fetchMock.mockReset()
})

describe('firmwareStore Proximity OTA handling', () => {
  it('resolves factory partition at 0x10000 for app0 and returns undefined for app1', () => {
    const store = useFirmwareStore()
    const manifest: FirmwareManifest = {
      version: '2.8.3.65961e2',
      mcu: 'esp32s3',
      platformioTarget: 'proximity-ota-heltec-v4',
      files: [
        {
          name: 'firmware-proximity-ota-heltec-v4-2.8.3.65961e2.bin',
          md5: '00000000000000000000000000000000',
          bytes: 1050000,
          part_name: 'app0',
        },
        {
          name: 'firmware-proximity-ota-heltec-v4-2.8.3.65961e2.factory.bin',
          md5: '11111111111111111111111111111111',
          bytes: 1120000,
        },
      ],
      part: [
        { name: 'nvs', type: 'data', subtype: 'nvs', offset: '0x9000', size: '0x5000', flags: '' },
        { name: 'phy_init', type: 'data', subtype: 'phy', offset: '0xe000', size: '0x2000', flags: '' },
        { name: 'factory', type: 'app', subtype: 'factory', offset: '0x10000', size: '0x200000', flags: '' },
        { name: 'spiffs', type: 'data', subtype: 'spiffs', offset: '0x210000', size: '0x20000', flags: '' },
        { name: 'fwstore', type: 'data', subtype: 'spiffs', offset: '0x230000', size: '0xdd0000', flags: '' },
      ],
    }

    store.manifest = manifest

    expect(store.getPartitionOffset(PARTITION_NAMES.APP0)).toBe(0x10000)
    expect(store.getPartitionOffset(PARTITION_NAMES.APP1)).toBeUndefined()
    expect(store.getPartitionOffset(PARTITION_NAMES.SPIFFS)).toBe(0x210000)
  })

  it('defaults shouldCleanInstall to true for proximity-ota profile and false for standard profiles', async () => {
    const store = useFirmwareStore()
    fetchMock.mockResolvedValue(new Response('# notes', { status: 200 }))

    const proximityFirmware = {
      id: 'alpha-v2.8.3.65961e2/proximity-ota - nRF BLE Proximity OTA',
      title: '2.8.3.65961e2/Proximity-OTA',
      version: '2.8.3.65961e2',
      channel: 'alpha',
      profile: 'proximity-ota - nRF BLE Proximity OTA',
      shortProfile: 'Proximity-OTA',
      targets: [{ board: 'proximity-ota-heltec-v4', variantName: 'proximity-ota-heltec-v4', platform: 'esp32-s3', basePath: 'builds/test' }],
    } as FirmwareResource

    await store.setSelectedFirmware(proximityFirmware)
    expect(store.shouldCleanInstall).toBe(true)

    const standardFirmware = {
      id: 'alpha-v2.8.3.65961e2/vanilla',
      title: '2.8.3.65961e2/vanilla',
      version: '2.8.3.65961e2',
      channel: 'alpha',
      profile: 'vanilla',
      shortProfile: 'vanilla',
      targets: [{ board: 'heltec-v4', variantName: 'heltec-v4', platform: 'esp32-s3', basePath: 'builds/test' }],
    } as FirmwareResource

    await store.setSelectedFirmware(standardFirmware)
    expect(store.shouldCleanInstall).toBe(false)
  })
})
