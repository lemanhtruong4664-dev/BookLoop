import { useEffect, useState, type FormEvent } from 'react';
import type {
  BookType,
  Listing,
  ListingCondition,
  ListingInput,
} from '../types/listing';

interface ListingFormProps {
  editingListing: Listing | null;
  defaultContactInfo?: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: ListingInput) => Promise<boolean>;
  onCancelEdit: () => void;
}

function normalizeCourseCodePreview(raw: string): string {
  return raw.trim().replace(/[\s-]+/g, '').toUpperCase();
}

const INPUT_CLASS =
  'w-full rounded-xl border border-line-strong bg-card px-s3 py-s2 text-sm text-ink placeholder:text-ink-muted transition focus:border-accent-brand focus:ring-2 focus:ring-accent-line focus:outline-none';

export function ListingForm({
  editingListing,
  defaultContactInfo = '',
  isSubmitting,
  errorMessage,
  onSubmit,
  onCancelEdit,
}: ListingFormProps) {
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [priceText, setPriceText] = useState('0');
  const [condition, setCondition] = useState<ListingCondition>('GOOD');
  const [bookType, setBookType] = useState<BookType>('ORIGINAL');
  const [contactInfo, setContactInfo] = useState(defaultContactInfo);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (editingListing) {
      setTitle(editingListing.title);
      setCourseCode(editingListing.courseCode);
      setPriceText(String(editingListing.price));
      setCondition(editingListing.condition);
      setBookType(editingListing.bookType);
      setContactInfo(editingListing.contactInfo ?? '');
      setNotes(editingListing.notes ?? '');
    } else {
      setTitle('');
      setCourseCode('');
      setPriceText('0');
      setCondition('GOOD');
      setBookType('ORIGINAL');
      setContactInfo(defaultContactInfo);
      setNotes('');
    }
  }, [editingListing]);

  useEffect(() => {
    if (!editingListing && defaultContactInfo) {
      setContactInfo((current) =>
        current === '' ? defaultContactInfo : current
      );
    }
  }, [editingListing, defaultContactInfo]);

  const normalizedPreview = normalizeCourseCodePreview(courseCode);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedPrice = priceText.trim() === '' ? Number.NaN : Number(priceText);

    const succeeded = await onSubmit({
      title,
      courseCode,
      price: parsedPrice,
      condition,
      bookType,
      contactInfo,
      notes: notes.trim() === '' ? null : notes,
    });

    if (succeeded && !editingListing) {
      setTitle('');
      setCourseCode('');
      setPriceText('0');
      setCondition('GOOD');
      setBookType('ORIGINAL');
      setContactInfo(contactInfo.trim() || defaultContactInfo);
      setNotes('');
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-s5 shadow-xs">
      <div className="mb-s4 flex items-center justify-between gap-s3">
        <h2 className="m-0 font-bold tracking-tight text-ink">
          {editingListing ? 'Edit Textbook Listing' : 'Post a Textbook'}
        </h2>
        {editingListing && (
          <button
            type="button"
            className="cursor-pointer rounded-lg border border-line bg-card px-s3 py-s1 text-xs font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
            onClick={onCancelEdit}
            disabled={isSubmitting}
          >
            Cancel Edit
          </button>
        )}
      </div>

      {errorMessage && (
        <div
          className="mb-s4 rounded-xl border border-err-line bg-err-bg px-s3 py-s2 text-sm text-err-ink"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-s3" noValidate>
        <div className="space-y-s3">
          <div className="flex flex-col gap-s1">
            <label
              htmlFor="title"
              className="text-xs font-semibold text-ink-secondary"
            >
              Book Title *
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Minna no Nihongo I (2nd Edition)"
              maxLength={120}
              required
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-s1">
            <label
              htmlFor="courseCode"
              className="flex items-center justify-between gap-s2 text-xs font-semibold text-ink-secondary"
            >
              <span>Course Code *</span>
              {normalizedPreview && (
                <span className="rounded-md bg-accent-tint px-s2 py-s1 text-[11px] font-bold text-accent-darker ring-1 ring-accent-line">
                  Preview: {normalizedPreview}
                </span>
              )}
            </label>
            <input
              id="courseCode"
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g., JPD113, MAE101, PRO192"
              required
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-s3 sm:grid-cols-3">
          <div className="flex flex-col gap-s1">
            <label
              htmlFor="price"
              className="text-xs font-semibold text-ink-secondary"
            >
              Price (VND, 0 = Free) *
            </label>
            <input
              id="price"
              type="number"
              min={0}
              step={1000}
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              required
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-s1">
            <label
              htmlFor="condition"
              className="text-xs font-semibold text-ink-secondary"
            >
              Condition *
            </label>
            <select
              id="condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
              className={INPUT_CLASS}
            >
              <option value="LIKE_NEW">Like New</option>
              <option value="GOOD">Good</option>
              <option value="FAIR">Fair</option>
            </select>
          </div>

          <div className="flex flex-col gap-s1">
            <label
              htmlFor="bookType"
              className="text-xs font-semibold text-ink-secondary"
            >
              Book Type *
            </label>
            <select
              id="bookType"
              value={bookType}
              onChange={(e) => setBookType(e.target.value as BookType)}
              className={INPUT_CLASS}
            >
              <option value="ORIGINAL">Original Print</option>
              <option value="PHOTOCOPY">Photocopy</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-s1">
          <label
            htmlFor="contactInfo"
            className="text-xs font-semibold text-ink-secondary"
          >
            Seller Contact *
          </label>
          <input
            id="contactInfo"
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Zalo: 09xx... or Messenger link"
            maxLength={120}
            required
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-s1">
          <label
            htmlFor="notes"
            className="flex items-center justify-between gap-s2 text-xs font-semibold text-ink-secondary"
          >
            <span>Notes &amp; Campus Meetup Spot</span>
            <span className="font-medium text-ink-muted">
              {notes.length} / 300
            </span>
          </label>
          <textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional: annotation details, preferred pickup at Alpha/Beta/Gamma building..."
            className={INPUT_CLASS}
          />
        </div>

        <div className="pt-s1">
          <button
            type="submit"
            className="w-full cursor-pointer rounded-xl bg-accent-dark px-s4 py-s2 text-sm font-semibold text-on-dark shadow-sm transition hover:bg-accent-darker disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Saving...'
              : editingListing
                ? 'Save Changes'
                : 'Create Listing'}
          </button>
        </div>
      </form>
    </section>
  );
}
