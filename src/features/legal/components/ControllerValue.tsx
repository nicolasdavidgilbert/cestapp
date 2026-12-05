import { Placeholder } from '@/src/features/legal/components/LegalDocument'

/** Renders a controller detail, highlighting it while it is still a "[...]" placeholder. */
export function ControllerValue({ value }: { value: string }) {
  return value.startsWith('[') ? <Placeholder>{value}</Placeholder> : <>{value}</>
}
