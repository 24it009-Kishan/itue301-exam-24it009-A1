import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import api from '../services/api';

/**
 * Searchable location autocomplete dropdown backed by India Post & OpenStreetMap APIs.
 * Supports clicking any suggestion or selecting a custom typed location.
 */
const LocationAutocomplete = ({
  id,
  label,
  placeholder,
  value,
  onChangeText,
  onSelectLocation,
}) => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get('/locations/search', {
          params: { q: query },
        });
        setResults(res.data.locations || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [value]);

  const handleSelect = (loc) => {
    onSelectLocation(loc);
    setIsOpen(false);
  };

  return (
    <div className="form-group autocomplete-wrapper" ref={wrapperRef}>
      {label && <label htmlFor={id}>{label}</label>}
      <div className="input-with-icon">
        <Search size={16} />
        <input
          id={id}
          type="text"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            if (value.trim().length >= 2) setIsOpen(true);
          }}
          onChange={(e) => {
            onChangeText(e.target.value);
            setIsOpen(e.target.value.trim().length >= 2);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsOpen(false);
          }}
        />
        {loading && <Loader2 size={16} className="spin-icon" />}
      </div>

      {isOpen && value.trim().length >= 2 && (
        <div className="autocomplete-dropdown" role="listbox">
          {loading && results.length === 0 ? (
            <div className="autocomplete-status">Searching India Post &amp; Maps...</div>
          ) : (
            <>
              {results.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  role="option"
                  className="autocomplete-item"
                  onClick={() => handleSelect(loc)}
                >
                  <MapPin size={15} className="autocomplete-pin" />
                  <div className="autocomplete-text">
                    <div className="autocomplete-title">
                      <span>{loc.label}</span>
                      {loc.pincode && (
                        <span className="autocomplete-pin-badge">{loc.pincode}</span>
                      )}
                    </div>
                    <div className="autocomplete-sub">{loc.displayAddress}</div>
                  </div>
                </button>
              ))}

              <button
                type="button"
                className="autocomplete-item autocomplete-custom"
                onClick={() =>
                  handleSelect({
                    label: value.trim(),
                    area: '',
                    city: value.trim(),
                    state: '',
                    pincode: /^\d{6}$/.test(value.trim()) ? value.trim() : '',
                  })
                }
              >
                <Search size={14} className="autocomplete-pin" />
                <span>
                  Use custom location: <strong>&ldquo;{value.trim()}&rdquo;</strong>
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default LocationAutocomplete;
