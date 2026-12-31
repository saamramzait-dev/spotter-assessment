import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import type { FormFieldProps } from '@/types'

export function FormField({ id, label, error, children }: FormFieldProps) {
  return (
    <Field data-invalid={error !== undefined} className="gap-1.5" data-animate>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
