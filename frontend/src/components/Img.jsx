import { useState } from 'react';
import { useImage } from '../images.js';

// Ảnh theo tên slot trong src/images.js (Google Drive → file local → khung chờ).
export default function Img({
  name, alt = '', className = '', style, waitForDrive, driveSize, fallbackSrc,
  placeholder = true, ...rest
}) {
  const { src, loading, fallbackSrc: localSrc } = useImage(name, { waitForDrive, driveSize, fallbackSrc });
  const [failed, setFailed] = useState({});
  const error = failed.source === src ? failed : {};
  const showing = error.primary ? localSrc : src;

  if (showing && !error.fallback) {
    return (
      <img
        src={showing}
        alt={alt}
        className={className}
        style={style}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed({ source: src, primary: true, fallback: showing === localSrc })}
        {...rest}
      />
    );
  }
  if (!placeholder) return null;
  return (
    <span
      className={`img-ph ${loading ? 'is-loading' : ''} ${className}`}
      style={style}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      {!loading && (
        <span>
          {alt || name}
          <small>{name}</small>
        </span>
      )}
    </span>
  );
}
