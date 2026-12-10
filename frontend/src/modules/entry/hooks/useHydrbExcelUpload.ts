import { useCallback } from 'react'
import type { HydrbBData } from '../../../shared/utils/hydrbExcelParser'
import {
  hydrbBToPowerForm,
  hydrbBToUpsForm,
  hydrbBToTankForm,
  hydrbBToEquipmentForm,
  hydrbBToConsumptionForm,
} from '../../../shared/utils/hydrbExcelParser'

/**
 * Hook to handle HYDRB.B Excel upload and fill all sections
 */
export function useHydrbExcelUpload() {
  const handleHydrbData = useCallback((data: HydrbBData) => {
    console.log('📊 HYDRB.B Excel Data Parsed:', data)

    // Store data in sessionStorage for each section to pick up
    sessionStorage.setItem('hydrbExcelData', JSON.stringify(data))
    sessionStorage.setItem('hydrbExcelTimestamp', Date.now().toString())

    // Show success notification
    console.log(`✅ HYDRB.B Data Ready:
      - ${data.transformers.length} Power Meters
      - ${data.upsData.length} UPS Units
      - ${data.tanks.length} Tanks
      - ${data.equipment.length} Equipment
      - Date: ${data.date}
    `)

    // Trigger custom event for sections to listen
    window.dispatchEvent(new CustomEvent('hydrbExcelUploaded', { detail: data }))

    return data
  }, [])

  return { handleHydrbData }
}

/**
 * Hook for Power Section to listen for HYDRB.B data
 */
export function usePowerSectionHydrbData(setValue: any) {
  const handleHydrbEvent = useCallback((event: CustomEvent<HydrbBData>) => {
    const data = event.detail
    const formValues = hydrbBToPowerForm(data)

    let filledCount = 0
    Object.entries(formValues).forEach(([key, value]) => {
      // Set values
      setValue(`${key}.initial`, value.initial, { shouldDirty: true })
      setValue(`${key}.final`, value.final, { shouldDirty: true })
      if (value.remarks) {
        setValue(`${key}.remarks`, value.remarks, { shouldDirty: true })
      }
      filledCount++
    })

    console.log(`✅ Power Section: Auto-filled ${filledCount} meters`)
  }, [setValue])

  // Listen for HYDRB.B upload event
  useCallback(() => {
    window.addEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    return () => {
      window.removeEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    }
  }, [handleHydrbEvent])
}

/**
 * Hook for UPS Section to listen for HYDRB.B data
 */
export function useUpsSectionHydrbData(setValue: any) {
  const handleHydrbEvent = useCallback((event: CustomEvent<HydrbBData>) => {
    const data = event.detail
    const formValues = hydrbBToUpsForm(data)

    let filledCount = 0
    Object.entries(formValues).forEach(([key, value]) => {
      setValue(`${key}.load`, value.load, { shouldDirty: true })
      if (value.remarks) {
        setValue(`${key}.remarks`, value.remarks, { shouldDirty: true })
      }
      filledCount++
    })

    console.log(`✅ UPS Section: Auto-filled ${filledCount} units`)
  }, [setValue])

  useCallback(() => {
    window.addEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    return () => {
      window.removeEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    }
  }, [handleHydrbEvent])
}

/**
 * Hook for Tank Section to listen for HYDRB.B data
 */
export function useTankSectionHydrbData(setValue: any) {
  const handleHydrbEvent = useCallback((event: CustomEvent<HydrbBData>) => {
    const data = event.detail
    const formValues = hydrbBToTankForm(data)

    let filledCount = 0
    Object.entries(formValues).forEach(([key, value]) => {
      setValue(`${key}.level`, value.level, { shouldDirty: true })
      if (value.remarks) {
        setValue(`${key}.remarks`, value.remarks, { shouldDirty: true })
      }
      filledCount++
    })

    console.log(`✅ Tank Section: Auto-filled ${filledCount} tanks`)
  }, [setValue])

  useCallback(() => {
    window.addEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    return () => {
      window.removeEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    }
  }, [handleHydrbEvent])
}

/**
 * Hook for Equipment Section to listen for HYDRB.B data
 */
export function useEquipmentSectionHydrbData(setValue: any) {
  const handleHydrbEvent = useCallback((event: CustomEvent<HydrbBData>) => {
    const data = event.detail
    const formValues = hydrbBToEquipmentForm(data)

    let filledCount = 0
    Object.entries(formValues).forEach(([key, value]) => {
      setValue(`${key}.status`, value.status, { shouldDirty: true })
      if (value.remarks) {
        setValue(`${key}.remarks`, value.remarks, { shouldDirty: true })
      }
      filledCount++
    })

    console.log(`✅ Equipment Section: Auto-filled ${filledCount} items`)
  }, [setValue])

  useCallback(() => {
    window.addEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    return () => {
      window.removeEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    }
  }, [handleHydrbEvent])
}

/**
 * Hook for Consumption Section to listen for HYDRB.B data
 */
export function useConsumptionSectionHydrbData(setValue: any) {
  const handleHydrbEvent = useCallback((event: CustomEvent<HydrbBData>) => {
    const data = event.detail
    const formValues = hydrbBToConsumptionForm(data)

    Object.entries(formValues).forEach(([key, value]) => {
      setValue(key, value, { shouldDirty: true })
    })

    console.log(`✅ Consumption Section: Auto-filled all fields`)
  }, [setValue])

  useCallback(() => {
    window.addEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    return () => {
      window.removeEventListener('hydrbExcelUploaded', handleHydrbEvent as EventListener)
    }
  }, [handleHydrbEvent])
}
