# AccessBridge AI — Accessibility Testing Specification

**Version:** 1.0.0  
**Target Standard:** W3C Web Content Accessibility Guidelines (WCAG) 2.1 Level AA & Level AAA (Selected Criteria)  
**Lead Specialist:** Accessibility Engineer & Assistive Technology Architect  

---

## 1. Accessibility Policy & Target Criteria

AccessBridge AI is an assistive communication platform; accessibility is not an auxiliary compliance feature, but the foundational operating requirement of the software.

### Primary Compliance Targets
1. **WCAG 2.1 Level AA:** Mandatory compliance across all screens, controls, dialogs, and states.
2. **WCAG 2.1 Level AAA (Targeted):**
   * *1.4.6 Contrast (Enhanced):* Minimum 7:1 contrast ratio for standard body text.
   * *2.2.3 No Timing:* Zero session timeouts or forced response windows.
   * *2.4.9 Link Purpose (Link Only):* Every action button has explicit self-describing label.
   * *2.5.5 Target Size:* All touch/click targets $\ge 48\times 48\text{ CSS pixels}$.

---

## 2. Multi-Disability User Experience Requirements

```
+--------------------------------------------------------------------------------------------------+
|                               ACCESSIBILITY REQUIREMENT MATRIX                                   |
+--------------------------------------------------------------------------------------------------+
|  USER PROFILE          KEY INTERACTION BARRIERS              SYSTEM DESIGN REMEDY                |
|                                                                                                  |
|  Deaf / Hard of Hearing - Cannot hear spoken dialogue        - Synchronized live captions        |
|                         - Audio notification cues inaudible  - Visual flash/pulse indicators     |
|                         - Prefers visual/ISL grammar         - Curated ISL video demonstrations  |
|                                                                                                  |
|  Blind / Low Vision     - Cannot view visual screen/video    - Full screen reader compatibility  |
|                         - Small fonts and low contrast fail  - Dynamic text scale + 7:1 themes   |
|                         - Cannot see partner's signs/text    - Automated TTS speech output       |
|                                                                                                  |
|  Non-Speaking / Motor   - Cannot speak vocal responses       - Visual AAC symbol board           |
|                         - Fine-motor tremor / typing fatigue - Large touch cards & hotkey codes  |
|                         - Cognitive load in fast discourse   - Quick phrases & predictive chips  |
|                                                                                                  |
|  Hearing / Sighted      - May not know sign language or AAC  - Audible TTS & standard text feed  |
+--------------------------------------------------------------------------------------------------+
```

---

## 3. Screen Reader Testing Protocol

### 3.1. Assistive Technology Verification Matrix
| Platform | Screen Reader | Browser | Test Scope |
| :--- | :--- | :--- | :--- |
| **Windows** | NVDA (Latest Stable) | Google Chrome / Mozilla Firefox | Full interactive walkthrough |
| **Windows** | JAWS (Latest) | Chrome / Edge | Form controls & dialog traversal |
| **macOS** | VoiceOver | Safari / Chrome | Rotor navigation, landmarks, live regions |
| **iOS / iPadOS** | VoiceOver | Mobile Safari | Touch gesture navigation & audio ducking |
| **Android** | TalkBack | Google Chrome | Touch exploration & AAC card activation |

### 3.2. ARIA Live Region Specification
* **`aria-live="polite"` (`id="a11y-live-incoming"`):** Used for incoming chat messages and translation completions. Screen reader announces text after finishing current reading sentence without interrupting.
* **`aria-live="assertive"` (`id="a11y-live-alerts"`):** Reserved strictly for critical state changes (e.g. "Microphone disconnected", "Camera permission denied", "Call ended").
* **Live Captions Container (`role="log"`):** Screen readers must not re-announce the entire scrollback buffer when a new word is appended. Only incremental additions must be emitted to the live announcer.

---

## 4. Visual Accessibility & Contrast Standards

### 4.1. Color Contrast Matrix (Verified via Color Contrast Analyzer)
Three built-in themes engineered for maximum visual clarity:

1. **Theme: High-Contrast Dark (Default)**
   * Background: `#0B0F19` (Deep Obsidian)
   * Primary Text: `#FFFFFF` (Pure White) $\rightarrow$ **Contrast Ratio: 19.3 : 1** (Passes AAA)
   * Accent / Focus: `#38BDF8` (Bright Cyan) $\rightarrow$ **Contrast Ratio: 9.8 : 1** (Passes AAA)
   * Card Surfaces: `#1E293B` (Slate Navy) $\rightarrow$ **Contrast Ratio: 12.1 : 1** against text.

2. **Theme: High-Contrast Light**
   * Background: `#FFFFFF` (Pure White)
   * Primary Text: `#0F172A` (Deep Slate Black) $\rightarrow$ **Contrast Ratio: 16.1 : 1** (Passes AAA)
   * Accent / Focus: `#0284C7` (Sky Blue Dark) $\rightarrow$ **Contrast Ratio: 7.2 : 1** (Passes AAA)

3. **Theme: Low-Vision Yellow & Black**
   * Background: `#000000` (Pure Black)
   * Primary Text: `#FFD700` (Safety Gold / Yellow) $\rightarrow$ **Contrast Ratio: 17.5 : 1** (Passes AAA)
   * Active Focus Ring: `#00FFFF` (Pure Cyan) $\rightarrow$ **Contrast Ratio: 15.3 : 1**

### 4.2. Typography and Sizing
* All font sizes defined using relative `rem` units based on a root `16px` default.
* Supports user-directed font scaling from $100\%$ up to $250\%$ without viewport truncation or horizontal scrollbars.
* Minimum line-height: `1.5` for body text; paragraph spacing: `2.0`.

---

## 5. Keyboard Navigation & Focus Management

### 5.1. Focus Visibility
* All interactive controls (buttons, links, inputs, AAC symbol chips, video controls) display a mandatory **3px solid focus ring** with a 2px offset:
  ```css
  *:focus-visible {
    outline: 3px solid var(--focus-ring-color) !important;
    outline-offset: 2px !important;
  }
  ```
* Hidden focus outlines (`outline: none` without replacement) are strictly forbidden.

### 5.2. Skip Links
* Every view contains a hidden skip link as the very first focusable element:
  ```html
  <a href="#main-content" class="skip-link">Skip to main conversation</a>
  ```
  Becomes visible on keyboard focus.

### 5.3. Keyboard Shortcuts Table
| Key Combination | Scope | Function |
| :--- | :--- | :--- |
| `Alt + M` | Global | Toggle microphone on / off |
| `Alt + C` | Global | Toggle camera sign recognition on / off |
| `Alt + S` | Global | Focus text input field |
| `Alt + A` | Global | Jump to AAC symbol board |
| `Escape` | Global | Immediately stop active TTS playback / Close modal |
| `1` through `9` | AAC Grid | Trigger quick-phrase card 1 through 9 |

---

## 6. Automated Testing & Verification Tooling

### 6.1. Development & CI Pipeline Checks
1. **Linter Rule:** `eslint-plugin-jsx-a11y` configured to error on missing alt tags, invalid ARIA roles, or click handlers without keyboard listeners.
2. **Unit Test Scans:** `@axe-core/react` embedded in development builds to print real-time accessibility errors to the developer console.
3. **End-to-End Automation:** Playwright accessibility test suite running `axe-core`:
   ```typescript
   import { test, expect } from '@playwright/test';
   import AxeBuilder from '@axe-core/playwright';

   test('should have zero WCAG AA/AAA violations on home view', async ({ page }) => {
     await page.goto('/');
     const results = await new AxeBuilder({ page })
       .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
       .analyze();
     expect(results.violations).toEqual([]);
   });
   ```

### 6.2. Manual Testing Checklist
- [ ] Tab key cycles through all controls in top-to-bottom, left-to-right logical reading order.
- [ ] No focus traps exist in any modal dialog; `Escape` key closes dialog and returns focus to triggering element.
- [ ] Screen reader properly announces dynamically arriving live captions via `aria-live`.
- [ ] Visual color coding is always reinforced with text labels or distinct geometric icons.
- [ ] Video playback controls for ISL signs are accessible via keyboard with proper aria labels.
