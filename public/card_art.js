// Card Art SVG Generators for Coup game characters
// These designs are custom inline SVGs styled with glowing gradients and neon overlays.

export function getCardSvg(character) {
  const char = character.toLowerCase();
  
  // Outer frame & gradients common setup
  let svgContent = '';
  
  switch(char) {
    case 'duke':
      svgContent = `
        <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="duke-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffb703"/>
              <stop offset="100%" stop-color="#d4af37"/>
            </linearGradient>
            <linearGradient id="duke-bg" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#2d1d4d"/>
              <stop offset="100%" stop-color="#140c26"/>
            </linearGradient>
          </defs>
          <!-- Background -->
          <rect width="100" height="130" rx="8" fill="url(#duke-bg)"/>
          <rect x="2" y="2" width="96" height="126" rx="6" fill="none" stroke="url(#duke-grad)" stroke-width="1.5" stroke-opacity="0.6"/>
          
          <!-- Crown Art -->
          <g transform="translate(15, 25)">
            <!-- Crown Base -->
            <path d="M 10 45 L 60 45 L 55 52 L 15 52 Z" fill="url(#duke-grad)" filter="drop-shadow(0px 0px 3px rgba(255, 183, 3, 0.6))"/>
            <!-- Crown Peaks -->
            <path d="M 10 45 L 12 25 L 22 35 L 35 15 L 48 35 L 58 25 L 60 45 Z" fill="url(#duke-grad)"/>
            <!-- Crown Jewels -->
            <circle cx="12" cy="22" r="2.5" fill="#fff" />
            <circle cx="35" cy="12" r="3" fill="#fff" />
            <circle cx="58" cy="22" r="2.5" fill="#fff" />
            <circle cx="22" cy="33" r="2" fill="#00f5d4" />
            <circle cx="48" cy="33" r="2" fill="#00f5d4" />
            <circle cx="35" cy="40" r="2.5" fill="#ff0054" />
          </g>
          <!-- Neon details -->
          <line x1="10" y1="105" x2="90" y2="105" stroke="#ffb703" stroke-width="1" stroke-dasharray="2, 2" stroke-opacity="0.4"/>
        </svg>
      `;
      break;
      
    case 'assassin':
      svgContent = `
        <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="assassin-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ff0054"/>
              <stop offset="100%" stop-color="#9a0032"/>
            </linearGradient>
            <linearGradient id="assassin-bg" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#210814"/>
              <stop offset="100%" stop-color="#0d0308"/>
            </linearGradient>
          </defs>
          <!-- Background -->
          <rect width="100" height="130" rx="8" fill="url(#assassin-bg)"/>
          <rect x="2" y="2" width="96" height="126" rx="6" fill="none" stroke="url(#assassin-grad)" stroke-width="1.5" stroke-opacity="0.6"/>
          
          <!-- Dagger/Crosshair Art -->
          <g transform="translate(15, 20)">
            <!-- Target Circle -->
            <circle cx="35" cy="40" r="22" fill="none" stroke="url(#assassin-grad)" stroke-width="1.5" stroke-dasharray="4, 2" stroke-opacity="0.8"/>
            <circle cx="35" cy="40" r="8" fill="none" stroke="#ff0054" stroke-width="1" stroke-opacity="0.6"/>
            <!-- Dagger Blade -->
            <path d="M 35 15 L 38 35 L 32 35 Z" fill="#e0e0e0" />
            <path d="M 35 35 L 35 65" stroke="#555" stroke-width="3" stroke-linecap="round"/>
            <!-- Hilt -->
            <line x1="27" y1="42" x2="43" y2="42" stroke="url(#assassin-grad)" stroke-width="3" stroke-linecap="round"/>
            <circle cx="35" cy="40" r="3" fill="#ff0054" filter="drop-shadow(0px 0px 4px #ff0054)"/>
          </g>
          <!-- Neon details -->
          <line x1="10" y1="105" x2="90" y2="105" stroke="#ff0054" stroke-width="1" stroke-dasharray="2, 2" stroke-opacity="0.4"/>
        </svg>
      `;
      break;

    case 'captain':
      svgContent = `
        <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="captain-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#00f5d4"/>
              <stop offset="100%" stop-color="#00bda5"/>
            </linearGradient>
            <linearGradient id="captain-bg" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#071b24"/>
              <stop offset="100%" stop-color="#020a0e"/>
            </linearGradient>
          </defs>
          <!-- Background -->
          <rect width="100" height="130" rx="8" fill="url(#captain-bg)"/>
          <rect x="2" y="2" width="96" height="126" rx="6" fill="none" stroke="url(#captain-grad)" stroke-width="1.5" stroke-opacity="0.6"/>
          
          <!-- Anchor / Ship Wheel Art -->
          <g transform="translate(15, 20)">
            <!-- Outer Ring -->
            <circle cx="35" cy="40" r="18" fill="none" stroke="url(#captain-grad)" stroke-width="2" stroke-opacity="0.5"/>
            <!-- Spokes -->
            <line x1="35" y1="15" x2="35" y2="65" stroke="url(#captain-grad)" stroke-width="1.5" stroke-opacity="0.7"/>
            <line x1="10" y1="40" x2="60" y2="40" stroke="url(#captain-grad)" stroke-width="1.5" stroke-opacity="0.7"/>
            <line x1="17.5" y1="22.5" x2="52.5" y2="57.5" stroke="url(#captain-grad)" stroke-width="1.5" stroke-opacity="0.7"/>
            <line x1="17.5" y1="57.5" x2="52.5" y2="22.5" stroke="url(#captain-grad)" stroke-width="1.5" stroke-opacity="0.7"/>
            <!-- Anchor overlay -->
            <path d="M 35 25 L 35 55 M 23 45 C 26 58, 44 58, 47 45 M 20 45 L 26 45 M 44 45 L 50 45" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
            <circle cx="35" cy="22" r="3" fill="none" stroke="#fff" stroke-width="2.5"/>
            <circle cx="35" cy="40" r="5" fill="#00f5d4" filter="drop-shadow(0px 0px 4px #00f5d4)"/>
          </g>
          <!-- Neon details -->
          <line x1="10" y1="105" x2="90" y2="105" stroke="#00f5d4" stroke-width="1" stroke-dasharray="2, 2" stroke-opacity="0.4"/>
        </svg>
      `;
      break;

    case 'jester':
      svgContent = `
        <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="jester-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#e0115f"/>
              <stop offset="100%" stop-color="#ff758f"/>
            </linearGradient>
            <linearGradient id="jester-bg" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#240718"/>
              <stop offset="100%" stop-color="#0e0209"/>
            </linearGradient>
          </defs>
          <!-- Background -->
          <rect width="100" height="130" rx="8" fill="url(#jester-bg)"/>
          <rect x="2" y="2" width="96" height="126" rx="6" fill="none" stroke="url(#jester-grad)" stroke-width="1.5" stroke-opacity="0.6"/>
          
          <!-- Jester Masks / Theater Art -->
          <g transform="translate(15, 20)">
            <!-- Comedy Mask -->
            <path d="M 22 28 C 15 28, 12 36, 12 44 C 12 56, 22 58, 22 58 C 22 58, 32 56, 32 44 C 32 36, 29 28, 22 28 Z" fill="url(#jester-grad)" fill-opacity="0.8"/>
            <circle cx="17" cy="38" r="2" fill="#000" />
            <circle cx="27" cy="38" r="2" fill="#000" />
            <path d="M 17 48 C 17 52, 27 52, 27 48" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/>
            
            <!-- Tragedy Mask overlay -->
            <path d="M 48 38 C 41 38, 38 46, 38 54 C 38 66, 48 68, 48 68 C 48 68, 58 66, 58 54 C 58 46, 55 38, 48 38 Z" fill="#fff" fill-opacity="0.9" filter="drop-shadow(0px 0px 4px rgba(255,255,255,0.4))"/>
            <circle cx="43" cy="48" r="2" fill="#000" />
            <circle cx="53" cy="48" r="2" fill="#000" />
            <path d="M 43 58 C 43 55, 53 55, 53 58" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/>
            
            <!-- Jester Hat Bells -->
            <circle cx="22" cy="22" r="3" fill="#ffb703" filter="drop-shadow(0px 0px 3px #ffb703)"/>
            <path d="M 22 28 Q 22 23, 22 25" fill="none" stroke="#ffb703" stroke-width="1.5"/>
            <circle cx="48" cy="32" r="3" fill="#ffb703" filter="drop-shadow(0px 0px 3px #ffb703)"/>
          </g>
          <!-- Neon details -->
          <line x1="10" y1="105" x2="90" y2="105" stroke="#e0115f" stroke-width="1" stroke-dasharray="2, 2" stroke-opacity="0.4"/>
        </svg>
      `;
      break;

    case 'contessa':
      svgContent = `
        <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="contessa-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#06d6a0"/>
              <stop offset="100%" stop-color="#00966e"/>
            </linearGradient>
            <linearGradient id="contessa-bg" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#08211a"/>
              <stop offset="100%" stop-color="#030d0a"/>
            </linearGradient>
          </defs>
          <!-- Background -->
          <rect width="100" height="130" rx="8" fill="url(#contessa-bg)"/>
          <rect x="2" y="2" width="96" height="126" rx="6" fill="none" stroke="url(#contessa-grad)" stroke-width="1.5" stroke-opacity="0.6"/>
          
          <!-- Shield & Rose/Heart Art -->
          <g transform="translate(15, 20)">
            <!-- Shield Outline -->
            <path d="M 15 15 L 55 15 C 55 35, 50 55, 35 65 C 20 55, 15 35, 15 15 Z" fill="none" stroke="url(#contessa-grad)" stroke-width="2.5" filter="drop-shadow(0px 0px 4px rgba(6, 214, 160, 0.5))"/>
            <!-- Rose/Lotus Overlay -->
            <path d="M 35 25 Q 35 45 35 45 Q 35 45 43 35 Q 35 30 35 25" fill="#ff0054" />
            <path d="M 35 25 Q 35 45 35 45 Q 35 45 27 35 Q 35 30 35 25" fill="#ff0054" />
            <path d="M 35 30 Q 35 48 35 48 M 27 38 C 29 45, 41 45, 43 38" fill="none" stroke="#fff" stroke-width="1.5"/>
            <!-- Stem -->
            <path d="M 35 48 Q 33 55, 35 60" fill="none" stroke="url(#contessa-grad)" stroke-width="2" stroke-linecap="round"/>
          </g>
          <!-- Neon details -->
          <line x1="10" y1="105" x2="90" y2="105" stroke="#06d6a0" stroke-width="1" stroke-dasharray="2, 2" stroke-opacity="0.4"/>
        </svg>
      `;
      break;

    default:
      svgContent = `
        <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
          <rect width="100" height="130" rx="8" fill="#111"/>
          <text x="50" y="65" fill="#fff" font-size="10" text-anchor="middle">Unknown</text>
        </svg>
      `;
  }
  
  return svgContent;
}

export function getCardBackSvg() {
  return `
    <svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="back-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#9d4edd"/>
          <stop offset="100%" stop-color="#5e17eb"/>
        </linearGradient>
        <linearGradient id="back-bg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#190e2b"/>
          <stop offset="100%" stop-color="#0a0512"/>
        </linearGradient>
      </defs>
      <!-- Card Body -->
      <rect width="100" height="130" rx="8" fill="url(#back-bg)"/>
      <rect x="2" y="2" width="96" height="126" rx="6" fill="none" stroke="url(#back-grad)" stroke-width="1.5" stroke-opacity="0.8"/>
      
      <!-- Tech Grid Patterns -->
      <line x1="10" y1="20" x2="90" y2="20" stroke="url(#back-grad)" stroke-width="0.5" stroke-opacity="0.3"/>
      <line x1="10" y1="110" x2="90" y2="110" stroke="url(#back-grad)" stroke-width="0.5" stroke-opacity="0.3"/>
      <line x1="20" y1="10" x2="20" y2="120" stroke="url(#back-grad)" stroke-width="0.5" stroke-opacity="0.3"/>
      <line x1="80" y1="10" x2="80" y2="120" stroke="url(#back-grad)" stroke-width="0.5" stroke-opacity="0.3"/>
      
      <!-- Central Glowing Node -->
      <circle cx="50" cy="65" r="16" fill="none" stroke="url(#back-grad)" stroke-width="1.5" filter="drop-shadow(0px 0px 5px #9d4edd)"/>
      <!-- Inner Design -->
      <polygon points="50,55 58,65 50,75 42,65" fill="#00f5d4" opacity="0.8" filter="drop-shadow(0px 0px 3px #00f5d4)"/>
      
      <!-- Corner Accents -->
      <rect x="5" y="5" width="6" height="6" fill="none" stroke="url(#back-grad)" stroke-width="1"/>
      <rect x="89" y="5" width="6" height="6" fill="none" stroke="url(#back-grad)" stroke-width="1"/>
      <rect x="5" y="119" width="6" height="6" fill="none" stroke="url(#back-grad)" stroke-width="1"/>
      <rect x="89" y="119" width="6" height="6" fill="none" stroke="url(#back-grad)" stroke-width="1"/>
    </svg>
  `;
}

export function getCoinSvg() {
  return `
    <svg viewBox="0 0 30 30" width="20" height="20" xmlns="http://www.w3.org/2000/svg" style="display:inline-block; vertical-align:middle;">
      <defs>
        <radialGradient id="coin-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffe47e"/>
          <stop offset="70%" stop-color="#ffb703"/>
          <stop offset="100%" stop-color="#d48c00"/>
        </radialGradient>
      </defs>
      <circle cx="15" cy="15" r="13" fill="url(#coin-grad)" stroke="#ffb703" stroke-width="1" filter="drop-shadow(0px 0px 3px rgba(255, 183, 3, 0.7))"/>
      <circle cx="15" cy="15" r="9" fill="none" stroke="#fff" stroke-width="0.8" stroke-dasharray="2, 1" stroke-opacity="0.6"/>
      <text x="15" y="19" fill="#5c3c00" font-family="'Orbitron', sans-serif" font-weight="900" font-size="12" text-anchor="middle">C</text>
    </svg>
  `;
}
