import { Directive, ElementRef, inject } from '@angular/core';
import { NgControl } from '@angular/forms';
import { FORM_FIELD } from '@angular/forms/signals';
import { DateAdapter, MAT_DATE_FORMATS } from '@angular/material/core';

@Directive({
  selector: '[appDateShortcutKeys]',
  host: { '(keydown)': 'onKeyDown($event)' },
})
export class DateShortcutKeysDirective {
  readonly #formField = inject(FORM_FIELD, { optional: true });
  readonly #ngControl = inject(NgControl, { optional: true });
  readonly #el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  readonly #dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  readonly #dateFormats = inject(MAT_DATE_FORMATS);

  onKeyDown(event: KeyboardEvent) {
    // Leave browser and OS shortcuts (Ctrl+T, Ctrl+Y, Cmd+M, ...) alone
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (['-', '+', 't', 'm', 'y'].includes(event.key)) {
      const inputDate = this.#parseInput();
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (!inputDate) {
        this.#setValue(today);
      } else {
        let newDate: Date;
        switch (event.key) {
          case '-':
            newDate = new Date(inputDate.setDate(inputDate.getDate() - 1));
            break;
          case '+':
            newDate = new Date(inputDate.setDate(inputDate.getDate() + 1));
            break;
          case 'm':
            newDate = new Date(
              inputDate.getFullYear(),
              inputDate.getMonth(),
              1
            );
            break;
          case 'y':
            newDate = new Date(inputDate.getFullYear(), 0, 1);
            break;
          case 't':
          default:
            newDate = today;
        }
        this.#setValue(newDate);
      }
      event.preventDefault();
    }
  }

  /**
   * Reads the typed text the way the datepicker on the same input does, so the
   * two agree on it: `new Date()` takes "6/15" as 2001 and rolls 2/30 over
   * into March, where the adapter gives this year and a parse error. Null when
   * the text is empty or not a date.
   */
  #parseInput(): Date | null {
    const date = this.#dateAdapter.parse(
      this.#el.nativeElement.value,
      this.#dateFormats.parse.dateInput
    );
    return date && this.#dateAdapter.isValid(date) ? date : null;
  }

  #setValue(date: Date): void {
    if (this.#formField) {
      this.#formField.state().value.set(date);
      this.#formField.state().markAsDirty();
    } else {
      this.#ngControl?.control?.patchValue(date);
      this.#ngControl?.control?.markAsDirty();
    }
  }
}
