/**
 * Shared visual components for referee data display.
 * Extracted from RefereePage so they can be reused on the
 * Bias Analysis page and Compare Referees page.
 */

// ======================== AVATAR ========================

/** Initials avatar circle. Generates a consistent colour from the name. */
export function RefereeAvatar({ name, size = 64 }: { name: string; size?: number }) {
    const initials = name.split(' ')
        .filter(Boolean)
        .map(w => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()

    // Generate a hue from the name for a unique-ish colour
    let hash = 0
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
    const hue = Math.abs(hash) % 360

    return (
        <div
            className="referee-avatar"
            style={{
                width: size,
                height: size,
                fontSize: size * 0.35,
                background: `hsl(${hue}, 45%, 35%)`,
                border: `3px solid hsl(${hue}, 45%, 50%)`,
            }}
        >
            {initials}
        </div>
    )
}

// ======================== BIAS DONUT ========================

/** Bias index donut gauge (0–10 scale). Green -> amber -> red gradient. */
export function BiasDonut({ value, size = 72 }: { value: number; size?: number }) {
    const clamped = Math.max(0, Math.min(10, value))
    const pct = clamped / 10
    const radius = (size - 10) / 2
    const circumference = 2 * Math.PI * radius
    const offset = circumference * (1 - pct)

    const hue = (1 - pct) * 120 // 120=green, 60=yellow, 0=red
    const colour = `hsl(${hue}, 80%, 55%)`

    return (
        <div className="bias-donut" style={{ width: size, height: size }}>
            <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
                <circle
                    cx={size / 2} cy={size / 2} r={radius}
                    fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={5}
                />
                <circle
                    cx={size / 2} cy={size / 2} r={radius}
                    fill="none" stroke={colour} strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
            </svg>
            <div className="bias-donut-value" style={{ color: colour }}>
                {clamped.toFixed(1)}
            </div>
        </div>
    )
}

// ======================== SPLIT BAR ========================

/** Home/Away split bar showing card distribution. */
export function SplitBar({ home, away }: { home: number; away: number }) {
    const total = home + away
    if (total === 0) return null
    const homePct = (home / total) * 100

    return (
        <div className="split-bar-container">
            <div className="split-bar-label">Home vs away card split</div>
            <div className="split-bar">
                <div className="split-bar-home" style={{ width: `${homePct}%` }}>
                    Home {home}
                </div>
                <div className="split-bar-away" style={{ width: `${100 - homePct}%` }}>
                    Away {away}
                </div>
            </div>
        </div>
    )
}

// ======================== HELPERS ========================

/** Return a CSS class for colour-coding a z-score by magnitude. */
export function zScoreClass(z: number): string {
    const abs = Math.abs(z)
    if (abs >= 2.0) return 'z-extreme'
    if (abs >= 1.0) return 'z-notable'
    return 'z-normal'
}

/** Format a z-score with sign and sigma symbol. */
export function formatZScore(z: number): string {
    return `${z > 0 ? '+' : ''}${z.toFixed(2)}σ`
}
