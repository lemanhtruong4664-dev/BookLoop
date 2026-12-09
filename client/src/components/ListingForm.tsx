import { useEffect, useState, type FormEvent } from 'react';
import type {
  BookType,
  Listing,
  ListingCondition,
  ListingInput,
} from '../types/listing';

interface ListingFormProps {
  editingListing: Listing | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: ListingInput) => Promise<boolean>;
  onCancelEdit: () => void;
}

function normalizeCourseCodePreview(raw: string): string {
  return raw.trim().replace(/[\s-]+/g, '').toUpperCase();
}

export function ListingForm({
  editingListing,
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
  const [contactInfo, setContactInfo] = useState('');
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
      setContactInfo('');
      setNotes('');
    }
  }, [editingListing]);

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
      setContactInfo('');
      setNotes('');
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{editingListing ? 'Edit Textbook Listing' : 'Post a Textbook'}</h2>
        {editingListing && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onCancelEdit}
            disabled={isSubmitting}
          >
            Cancel Edit
          </button>
        )}
      </div>

      {errorMessage && (
        <div className="alert alert-error" role="alert">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="listing-form" noValidate>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="title">Book Title *</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Minna no Nihongo I (2nd Edition)"
              maxLength={120}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="courseCode">
              Course Code *
              {normalizedPreview && (
                <span className="code-preview">Preview: {normalizedPreview}</span>
              )}
            </label>
            <input
              id="courseCode"
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g., JPD113, MAE101, PRO192"
              required
            />
          </div>
        </div>

        <div className="form-row form-row-three">
          <div className="form-group">
            <label htmlFor="price">Price (VND, 0 = Free) *</label>
            <input
              id="price"
              type="number"
              min={0}
              step={1000}
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="condition">Condition *</label>
            <select
              id="condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
            >
              <option value="LIKE_NEW">Like New</option>
              <option value="GOOD">Good</option>
              <option value="FAIR">Fair</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="bookType">Book Type *</label>
            <select
              id="bookType"
              value={bookType}
              onChange={(e) => setBookType(e.target.value as BookType)}
            >
              <option value="ORIGINAL">Original Print</option>
              <option value="PHOTOCOPY">Photocopy</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="contactInfo">Seller Contact *</label>
          <input
            id="contactInfo"
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Zalo: 09xx... or Messenger link"
            maxLength={120}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="notes">
            Notes & Campus Meetup Spot
            <span className="char-counter">{notes.length} / 300</span>
          </label>
          <textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional: annotation details, preferred pickup at Alpha/Beta/Gamma building..."
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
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
