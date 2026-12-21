import { useId } from 'react';
import type { ReactNode } from 'react';
import {
  Controller,
  type Control,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';
import { Label } from './label';
import { cn } from '../../lib/cn';

/**
 * FormField'ın render-prop çocuğuna geçirdiği erişilebilirlik meta verisi.
 * Kontrol komponenti (Input/Select/Checkbox/…) bunları birebir kullanmalı:
 * `id={meta.id}` (Label eşleşmesi), `aria-describedby={meta.describedBy}`,
 * `error={meta.invalid}`.
 */
export interface FormFieldMeta {
  id: string;
  error?: string;
  invalid: boolean;
  describedBy: string | undefined;
}

export interface FormFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> {
  name: TName;
  control: Control<TFieldValues>;
  label: string;
  description?: string;
  required?: boolean;
  className?: string;
  children: (field: ControllerRenderProps<TFieldValues, TName>, meta: FormFieldMeta) => ReactNode;
}

/**
 * RHF `Controller` sarmalayıcısı: Label + kontrol + açıklama + hata satırını
 * tek bir erişilebilir birim halinde bağlar (teknik-mimari.md §9.3). Kontrolün
 * kendisi render-prop üzerinden verilir — böylece Input/Select/Checkbox/Radio/
 * Switch/Textarea'nın hepsiyle tip güvenli biçimde çalışır (`any` yok).
 */
export function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({ name, control, label, description, required = false, className, children }: FormFieldProps<TFieldValues, TName>) {
  const fieldId = useId();
  const descriptionId = `${fieldId}-description`;
  const errorId = `${fieldId}-error`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const describedBy =
          [description ? descriptionId : null, fieldState.error ? errorId : null].filter(Boolean).join(' ') ||
          undefined;
        const meta: FormFieldMeta = {
          id: fieldId,
          error: fieldState.error?.message,
          invalid: Boolean(fieldState.error),
          describedBy,
        };
        return (
          <div className={cn('flex flex-col gap-1.5', className)}>
            <Label htmlFor={fieldId} required={required}>
              {label}
            </Label>
            {children(field, meta)}
            {description ? (
              <p id={descriptionId} className="text-caption text-natural-text-muted">
                {description}
              </p>
            ) : null}
            {fieldState.error ? (
              <p id={errorId} role="alert" className="text-caption text-semantic-danger">
                {fieldState.error.message}
              </p>
            ) : null}
          </div>
        );
      }}
    />
  );
}
