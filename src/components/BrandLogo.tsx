import React from 'react';

export interface BrandLogoProps {
  variant?: 'mark' | 'wordmark' | 'lockup' | 'mono';
  size?: number;
  className?: string;
  title?: string;
  decorative?: boolean;
}

const BRAND_LOGO_STYLES = `
.tlk-brand-logo {
  --tlk-stem: #102A56;
  --tlk-stem-lit: #3478F6;
  --tlk-bar: #3478F6;
  --tlk-flap: #87B9FF;
  --tlk-crease: #0B1E3D;
  --tlk-wordmark: #102A56;
  --tlk-wordmark-accent: #3478F6;
  --tlk-subtitle: #475467;
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
[data-theme='dark'] .tlk-brand-logo {
  --tlk-stem: #2563EB;
  --tlk-stem-lit: #87B9FF;
  --tlk-bar: #3478F6;
  --tlk-flap: #DCEBFF;
  --tlk-crease: #0B1E3D;
  --tlk-wordmark: #F7F9FC;
  --tlk-wordmark-accent: #87B9FF;
  --tlk-subtitle: #94A3B8;
}
[data-design-system='swiss-brutalism'] .tlk-brand-logo,
[data-design-system='editorial-newspaper'] .tlk-brand-logo {
  --tlk-stem: var(--text-primary, #101828);
  --tlk-stem-lit: var(--text-primary, #101828);
  --tlk-bar: var(--text-primary, #101828);
  --tlk-flap: var(--text-secondary, #525252);
  --tlk-crease: var(--bg-surface, #FFFFFF);
  --tlk-wordmark: var(--text-primary, #101828);
  --tlk-wordmark-accent: var(--text-primary, #101828);
  --tlk-subtitle: var(--text-secondary, #525252);
}
`;

function FoldedTMarkFacets() {
  return (
    <>
      <polygon points="25,23 34,23 34,56 25,56" fill="var(--tlk-stem, #102A56)" />
      <polygon points="34,23 39,23 39,56 34,56" fill="var(--tlk-stem-lit, #3478F6)" />
      <polygon points="25,23 39,23 39,27 25,30" fill="var(--tlk-crease, #0B1E3D)" />
      <polygon points="9,10 42,10 42,23 9,23" fill="var(--tlk-bar, #3478F6)" />
      <polygon points="42,10 42,23 38,23" fill="var(--tlk-crease, #0B1E3D)" />
      <polygon points="42,10 55,23 42,23" fill="var(--tlk-flap, #87B9FF)" />
    </>
  );
}

function FoldedTMonoFacets() {
  return (
    <>
      <polygon points="9,10 40,10 40,23 9,23" fill="currentColor" />
      <polygon points="42.5,10 55,22.5 42.5,22.5" fill="currentColor" />
      <polygon points="25,25.5 39,25.5 39,56 25,56" fill="currentColor" />
    </>
  );
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'mark',
  size = 32,
  className,
  title = 'Tender LK',
  decorative = false,
}) => {
  const classes = className ? `tlk-brand-logo ${className}` : 'tlk-brand-logo';
  const a11yProps = decorative
    ? { 'aria-hidden': true as const, focusable: false as const }
    : { role: 'img' as const, 'aria-label': title };

  if (variant === 'mono') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className={classes}
        data-brand-variant="mono"
        {...a11yProps}
      >
        {!decorative && <title>{title}</title>}
        <FoldedTMonoFacets />
      </svg>
    );
  }

  if (variant === 'wordmark') {
    const width = Math.round((size * 280) / 64);
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 280 64"
        width={width}
        height={size}
        className={classes}
        data-brand-variant="wordmark"
        {...a11yProps}
      >
        {!decorative && <title>{title}</title>}
        <style>{BRAND_LOGO_STYLES}</style>
        <FoldedTMarkFacets />
        <text
          x="72"
          y="44"
          fontFamily="var(--font-display, 'Inter', 'Helvetica Neue', Arial, sans-serif)"
          fontSize="34"
          fontWeight="800"
          letterSpacing="-0.03em"
          fill="var(--tlk-wordmark, #102A56)"
        >
          Tender{' '}
          <tspan fill="var(--tlk-wordmark-accent, #3478F6)">LK</tspan>
        </text>
      </svg>
    );
  }

  if (variant === 'lockup') {
    const width = Math.round((size * 320) / 136);
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 320 136"
        width={width}
        height={size}
        className={classes}
        data-brand-variant="lockup"
        {...a11yProps}
      >
        {!decorative && <title>{title}</title>}
        <style>{BRAND_LOGO_STYLES}</style>
        <g transform="translate(128, 6)">
          <FoldedTMarkFacets />
        </g>
        <text
          x="160"
          y="100"
          textAnchor="middle"
          fontFamily="var(--font-display, 'Inter', 'Helvetica Neue', Arial, sans-serif)"
          fontSize="30"
          fontWeight="800"
          letterSpacing="-0.03em"
          fill="var(--tlk-wordmark, #102A56)"
        >
          Tender{' '}
          <tspan fill="var(--tlk-wordmark-accent, #3478F6)">LK</tspan>
        </text>
        <text
          x="160"
          y="122"
          textAnchor="middle"
          fontFamily="var(--font-sans, 'Inter', 'Helvetica Neue', Arial, sans-serif)"
          fontSize="10.5"
          fontWeight="600"
          letterSpacing="0.13em"
          fill="var(--tlk-subtitle, #475467)"
        >
          SRI LANKA PROCUREMENT INTELLIGENCE
        </text>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={classes}
      data-brand-variant="mark"
      {...a11yProps}
    >
      {!decorative && <title>{title}</title>}
      <style>{BRAND_LOGO_STYLES}</style>
      <FoldedTMarkFacets />
    </svg>
  );
};

export default BrandLogo;
