export function BarberIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="360" height="220" rx="16" fill="#EFF5F1" />
      <rect x="28" y="28" width="304" height="164" rx="10" fill="#FBFDFB" stroke="#D7E4DC" />
      {/* Sunlit window slats */}
      <rect x="46" y="46" width="84" height="114" rx="6" fill="#E1EDE6" />
      <line x1="67" y1="46" x2="67" y2="160" stroke="#FBFDFB" strokeWidth="3" />
      <line x1="88" y1="46" x2="88" y2="160" stroke="#FBFDFB" strokeWidth="3" />
      <line x1="109" y1="46" x2="109" y2="160" stroke="#FBFDFB" strokeWidth="3" />
      {/* Arch mirror */}
      <path
        d="M158 148V88C158 68.1177 174.118 52 194 52C213.882 52 230 68.1177 230 88V148H158Z"
        fill="#EFF5F1"
        stroke="#0B3B2B"
        strokeWidth="2.5"
      />
      <path d="M174 86L194 66" stroke="#008542" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M174 102L210 66" stroke="#B7CFC1" strokeWidth="2" strokeLinecap="round" />
      {/* Minimal counter & barber chair */}
      <rect x="148" y="148" width="92" height="12" rx="4" fill="#0B3B2B" />
      <rect x="176" y="160" width="36" height="32" rx="4" fill="#D7E4DC" />
      {/* Time-slot ticket stack */}
      <rect x="254" y="64" width="60" height="96" rx="8" fill="#0B3B2B" />
      <rect x="264" y="78" width="40" height="8" rx="4" fill="#4BA87A" />
      <rect x="264" y="96" width="40" height="6" rx="3" fill="#2A5B49" />
      <rect x="264" y="110" width="28" height="6" rx="3" fill="#2A5B49" />
      <rect x="264" y="128" width="40" height="18" rx="6" fill="#008542" />
      {/* Subtle botanical leaf */}
      <path
        d="M52 192C52 174 66 164 82 164C82 182 68 192 52 192Z"
        fill="#008542"
        fillOpacity="0.85"
      />
      <path d="M84 192C84 178 96 170 108 170C108 184 96 192 84 192Z" fill="#0B3B2B" />
    </svg>
  )
}

export function ClinicIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="360" height="220" rx="16" fill="#EFF5F1" />
      <rect x="28" y="28" width="304" height="164" rx="10" fill="#FBFDFB" stroke="#D7E4DC" />
      {/* Architectural reception wall */}
      <rect x="46" y="48" width="128" height="144" rx="8" fill="#EFF5F1" />
      <circle cx="110" cy="96" r="28" fill="#FBFDFB" stroke="#0B3B2B" strokeWidth="2.5" />
      <rect x="104" y="82" width="12" height="28" rx="3" fill="#008542" />
      <rect x="96" y="90" width="28" height="12" rx="3" fill="#008542" />
      {/* Reception desk */}
      <rect x="46" y="142" width="128" height="50" rx="6" fill="#0B3B2B" />
      <rect x="64" y="158" width="92" height="6" rx="3" fill="#2A5B49" />
      {/* Calm schedule calendar grid */}
      <rect
        x="196"
        y="54"
        width="118"
        height="114"
        rx="10"
        fill="#FBFDFB"
        stroke="#D7E4DC"
        strokeWidth="2"
      />
      <rect x="196" y="54" width="118" height="26" rx="10" fill="#0B3B2B" />
      <rect x="210" y="64" width="54" height="6" rx="3" fill="#EFF5F1" />
      <circle cx="294" cy="67" r="4" fill="#4BA87A" />
      <rect x="210" y="94" width="26" height="18" rx="4" fill="#EFF5F1" />
      <rect x="242" y="94" width="26" height="18" rx="4" fill="#008542" />
      <rect x="274" y="94" width="26" height="18" rx="4" fill="#EFF5F1" />
      <rect x="210" y="118" width="26" height="18" rx="4" fill="#EFF5F1" />
      <rect x="242" y="118" width="26" height="18" rx="4" fill="#EFF5F1" />
      <rect x="274" y="118" width="26" height="18" rx="4" fill="#D7E4DC" />
      <rect x="210" y="142" width="58" height="12" rx="4" fill="#EFF5F1" />
      {/* Leaf accent */}
      <path d="M294 192C294 176 306 168 320 168C320 184 308 192 294 192Z" fill="#008542" />
    </svg>
  )
}

export function CafeIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="360" height="220" rx="16" fill="#EFF5F1" />
      <rect x="28" y="28" width="304" height="164" rx="10" fill="#FBFDFB" stroke="#D7E4DC" />
      {/* Overhead pendant lamps */}
      <line x1="108" y1="28" x2="108" y2="56" stroke="#0B3B2B" strokeWidth="2" />
      <path
        d="M88 74C88 62.9543 96.9543 54 108 54C119.046 54 128 62.9543 128 74H88Z"
        fill="#0B3B2B"
      />
      <line x1="252" y1="28" x2="252" y2="56" stroke="#0B3B2B" strokeWidth="2" />
      <path
        d="M232 74C232 62.9543 240.954 54 252 54C263.046 54 272 62.9543 272 74H232Z"
        fill="#008542"
      />
      {/* Table floor plan with open & reserved tables */}
      <rect
        x="52"
        y="102"
        width="112"
        height="66"
        rx="12"
        fill="#EFF5F1"
        stroke="#008542"
        strokeWidth="2"
      />
      <circle cx="80" cy="94" r="7" fill="#D7E4DC" />
      <circle cx="136" cy="94" r="7" fill="#D7E4DC" />
      <circle cx="80" cy="176" r="7" fill="#D7E4DC" />
      <circle cx="136" cy="176" r="7" fill="#D7E4DC" />
      {/* Ceramic cup on open table */}
      <circle cx="108" cy="135" r="14" fill="#FBFDFB" stroke="#0B3B2B" strokeWidth="2" />
      <circle cx="108" cy="135" r="7" fill="#0B3B2B" fillOpacity="0.15" />

      <rect x="196" y="102" width="112" height="66" rx="12" fill="#0B3B2B" />
      <circle cx="224" cy="94" r="7" fill="#008542" />
      <circle cx="280" cy="94" r="7" fill="#008542" />
      <circle cx="224" cy="176" r="7" fill="#008542" />
      <circle cx="280" cy="176" r="7" fill="#008542" />
      <rect x="224" y="129" width="56" height="12" rx="6" fill="#4BA87A" />
      {/* Floor line */}
      <line x1="44" y1="192" x2="316" y2="192" stroke="#D7E4DC" strokeWidth="2" />
    </svg>
  )
}
