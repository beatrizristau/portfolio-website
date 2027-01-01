/* DOM elements used by the navigation and scroll progress bar */
const header = document.getElementById('siteHeader');
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
const scrollProgress = document.getElementById('scrollProgress');
const sectionLinks = [...navLinks.querySelectorAll('a')];
const sections = sectionLinks.map(link => document.querySelector(link.hash));
const mobileViewport = window.matchMedia('(max-width: 760px)');

/* Enable JavaScript-specific styles and set content that changes over time */
document.documentElement.classList.add('js');
navToggle.hidden = false;
document.getElementById('year').textContent = new Date().getFullYear();

/* Shared translation helper (loaded from i18n.js). */
const i18n = window.portfolioI18n;
const langToggle = document.getElementById('langToggle');
const themeToggle = document.getElementById('themeToggle');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

/* Theme toggle with localStorage persistence and browser UI theme-color sync. */
function applyTheme(theme) {
  const isLight = theme === 'light';
  document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
  const label = i18n.t(isLight ? 'theme.toDark' : 'theme.toLight');
  themeToggle.setAttribute('aria-label', label);
  themeToggle.setAttribute('title', label);
  themeToggle.setAttribute('aria-pressed', String(isLight));
  if (themeColorMeta) themeColorMeta.setAttribute('content', isLight ? '#f6f9fc' : '#090c15');
}

applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
themeToggle.hidden = false;
themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(nextTheme);
  try {
    localStorage.setItem('theme', nextTheme);
  } catch {
    /* Ignore storage errors in restricted browsing contexts. */
  }
});

/* Close the mobile navigation and optionally return keyboard focus to its button */
function closeMenu(returnFocus = false) {
  navLinks.classList.remove('is-open');
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', i18n.t('nav.open'));
  if (returnFocus) navToggle.focus();
}

/* Open or close the mobile navigation when its menu button is selected */
navToggle.addEventListener('click', () => {
  const isOpen = navToggle.getAttribute('aria-expanded') !== 'true';
  navLinks.classList.toggle('is-open', isOpen);
  navToggle.setAttribute('aria-expanded', String(isOpen));
  navToggle.setAttribute('aria-label', i18n.t(isOpen ? 'nav.close' : 'nav.open'));
});

/* Close the mobile navigation after the visitor selects a page link */
sectionLinks.forEach(link => link.addEventListener('click', () => closeMenu()));
document.querySelector('.brand').addEventListener('click', () => closeMenu());

/* Allow keyboard users to close the mobile navigation with the Escape key */
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') closeMenu(true);
});

/* Close the mobile navigation after a click or focus change outside the header */
document.addEventListener('click', event => {
  if (!header.contains(event.target)) closeMenu();
});
header.addEventListener('focusout', event => {
  if (!header.contains(event.relatedTarget)) closeMenu();
});

/* Reset the mobile menu when the page crosses the mobile breakpoint */
mobileViewport.addEventListener('change', () => closeMenu());

/* Update the progress bar, sticky header, and currently active navigation link */
let scrollScheduled = false;
function updateScroll() {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  scrollProgress.style.transform = `scaleX(${progress})`;
  header.classList.toggle('is-scrolled', window.scrollY > 10);
  let activeSection = null;
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= 150) activeSection = section.id;
  }
  if (progress > .995) activeSection = sections.at(-1).id;
  for (const link of sectionLinks) {
    if (link.hash === `#${activeSection}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  scrollScheduled = false;
}

/* Use one animation frame per update to keep scroll handling smooth */
function scheduleScroll() {
  if (!scrollScheduled) {
    scrollScheduled = true;
    window.requestAnimationFrame(updateScroll);
  }
}

/* Recalculate scroll-related UI when the page moves, resizes, or restores */
window.addEventListener('scroll', scheduleScroll, { passive: true });
window.addEventListener('resize', scheduleScroll);
window.addEventListener('pageshow', scheduleScroll);
new ResizeObserver(scheduleScroll).observe(document.body);
updateScroll();

/* Accessible skills tabs: all categories remain available without JavaScript. */
const skillTabs = document.getElementById('skillTabs');
const skillButtons = [...skillTabs.querySelectorAll('[role="tab"]')];
const skillPanel = document.getElementById('skills-panel');
const skillCategories = [...skillPanel.querySelectorAll('[data-skill-category]')];

function selectSkillTab(button) {
  const category = button.dataset.skillFilter;
  for (const tab of skillButtons) {
    const selected = tab === button;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  for (const group of skillCategories) {
    group.hidden = category !== 'all' && group.dataset.skillCategory !== category;
  }
  skillPanel.setAttribute('aria-labelledby', button.id);
  scheduleScroll();
}

skillButtons.forEach((button, index) => {
  button.addEventListener('click', () => selectSkillTab(button));
  button.addEventListener('keydown', event => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % skillButtons.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + skillButtons.length) % skillButtons.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = skillButtons.length - 1;
    else return;
    event.preventDefault();
    const nextTab = skillButtons[nextIndex];
    selectSkillTab(nextTab);
    nextTab.focus();
  });
});
skillPanel.setAttribute('role', 'tabpanel');
skillPanel.tabIndex = 0;
selectSkillTab(skillButtons[0]);
skillTabs.hidden = false;

/* Sort the actual card elements so visual and reading order stay aligned. */
const projectGrid = document.getElementById('projects-grid');
const projectSort = document.getElementById('projectSort');
const projectSortStatus = document.getElementById('projectSortStatus');
let sortAscending = false;
const projectCards = [...projectGrid.querySelectorAll('.project-card')].map((card, index) => ({
  card,
  index,
  year: Number(card.querySelector('time')?.dateTime),
}));

function sortProjects(announce = false) {
  const direction = sortAscending ? 1 : -1;
  const sorted = [...projectCards].sort((a, b) => {
    // Undated projects stay at the end; equal years retain their original order.
    if (!Number.isFinite(a.year)) return Number.isFinite(b.year) ? 1 : a.index - b.index;
    if (!Number.isFinite(b.year)) return -1;
    return direction * (a.year - b.year) || a.index - b.index;
  });
  sorted.forEach(({ card }, index) => {
    card.querySelector('.project-index').textContent = String(index + 1).padStart(2, '0');
    projectGrid.append(card);
  });
  if (announce) {
    projectSortStatus.textContent = i18n.t(direction === 1 ? 'projects.announcedOldest' : 'projects.announcedNewest');
  }
  projectSort.textContent = i18n.t(direction === 1 ? 'projects.sortOldest' : 'projects.sortNewest');
  projectSort.setAttribute('aria-pressed', String(sortAscending));
  scheduleScroll();
}

projectSort.addEventListener('click', () => {
  sortAscending = !sortAscending;
  sortProjects(true);
});
sortProjects();
document.getElementById('projectSortControl').hidden = false;

const gallery = document.getElementById('grind-gallery');
const galleryControls = document.querySelector('.grind-controls');
const [previousScreen, nextScreen] = galleryControls.querySelectorAll('button');

function moveGallery(direction) {
  const [first, second] = gallery.children;
  gallery.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
}

function updateGalleryControls() {
  previousScreen.disabled = gallery.scrollLeft <= 1;
  nextScreen.disabled = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 1;
}

previousScreen.addEventListener('click', () => moveGallery(-1));
nextScreen.addEventListener('click', () => moveGallery(1));
gallery.addEventListener('scroll', updateGalleryControls);
new ResizeObserver(updateGalleryControls).observe(gallery);
galleryControls.hidden = false;

/* Reuse the same share icon and native share / clipboard fallback across project cards. */
const shareIconMarkup = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.3 11 7.4-4.5M8.3 13l7.4 4.5"/></svg>';

async function shareProjectLink(button, title, url) {
  const shareData = { title, url };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
    } catch (error) {
      if (error?.name !== 'AbortError') throw error;
    }
    return;
  }
  await navigator.clipboard.writeText(url);
  button.setAttribute('aria-label', i18n.t('projects.linkCopied', { title }));
}

const shareButtons = [...document.querySelectorAll('.project-arrow')];

function updateShareLabels() {
  shareButtons.forEach(shareButton => {
    const projectCard = shareButton.closest('.project-card');
    const title = shareButton.dataset.shareTitle || projectCard.querySelector('h3').textContent.trim();
    shareButton.setAttribute('aria-label', i18n.t('projects.share', { title }));
  });
}

/* Turn the secondary project icon into a share action instead of another repository link. */
shareButtons.forEach(shareButton => {
  shareButton.innerHTML = shareIconMarkup;
  const projectCard = shareButton.closest('.project-card');
  const projectTitle = shareButton.dataset.shareTitle || projectCard.querySelector('h3').textContent.trim();
  const projectLink = shareButton.closest('a.project-link');
  if (!projectLink) {
    const targetId = shareButton.dataset.shareTarget || projectCard.id;
    const shareUrl = `${window.location.origin}${window.location.pathname}#${targetId}`;
    shareButton.setAttribute('aria-label', i18n.t('projects.share', { title: projectTitle }));
    shareButton.addEventListener('click', () => shareProjectLink(shareButton, projectTitle, shareUrl));
    return;
  }
  projectLink.querySelector('.project-link-label')?.remove();
  projectLink.querySelector('.project-link-icons').removeAttribute('aria-hidden');
  shareButton.setAttribute('role', 'button');
  shareButton.setAttribute('tabindex', '0');
  shareButton.setAttribute('aria-label', i18n.t('projects.share', { title: projectTitle }));
  const shareProject = event => {
    event.preventDefault();
    event.stopPropagation();
    return shareProjectLink(shareButton, projectTitle, projectLink.href);
  };
  shareButton.addEventListener('click', shareProject);
  shareButton.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      shareProject(event);
    }
  });
});

// Close only when both ends of a pointer click are outside the dialog card.
function outsideDialogCard(dialog, event) {
  const bounds = dialog.getBoundingClientRect();
  return event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom;
}

function bindDialogBackdropClose(dialog) {
  let backdropPressed = false;
  dialog.addEventListener('pointerdown', event => {
    backdropPressed = event.target === dialog && outsideDialogCard(dialog, event);
  });
  dialog.addEventListener('click', event => {
    if (backdropPressed && event.target === dialog && outsideDialogCard(dialog, event)) dialog.close();
    backdropPressed = false;
  });
}

/* Grind modal dialog, keeping the inline details disclosure as a no-JavaScript fallback. */
const grindCard = document.getElementById('grind');
const grindActions = document.getElementById('grindActions');
const grindTrigger = document.getElementById('grindTrigger');
const grindDetails = document.querySelector('.grind-details');
const grindContent = document.getElementById('grindContent');
const grindDialog = document.getElementById('grindDialog');

if (typeof grindDialog.showModal === 'function') {
  const openGrindDialog = () => {
    if (grindDialog.open) return;
    grindDialog.showModal();
    document.documentElement.classList.add('grind-dialog-open');
    gallery.style.scrollBehavior = 'auto';
    gallery.scrollLeft = 0;
    gallery.style.scrollBehavior = '';
    updateGalleryControls();
  };

  const openGrindFromHash = () => {
    if (window.location.hash !== '#grind') return;
    grindCard.scrollIntoView({ behavior: 'instant', block: 'start' });
    scheduleScroll();
    openGrindDialog();
  };

  grindDialog.append(grindContent);
  grindDetails.hidden = true;
  grindActions.hidden = false;
  grindTrigger.addEventListener('click', openGrindDialog);
  window.addEventListener('hashchange', openGrindFromHash);
  openGrindFromHash();
}

document.getElementById('closeGrindDialog').addEventListener('click', () => grindDialog.close());
grindDialog.addEventListener('close', () => {
  document.documentElement.classList.remove('grind-dialog-open');
  if (window.location.hash === '#grind') {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  grindTrigger.focus({ preventScroll: true });
});
bindDialogBackdropClose(grindDialog);

/* Direct contact modal, with the contact section as a no-JavaScript fallback. */
const talkTrigger = document.getElementById('talkTrigger');
const emailContactTrigger = document.getElementById('emailContactTrigger');
const contactDialog = document.getElementById('contactDialog');
const copyContactEmail = document.getElementById('copyContactEmail');
const emailCopyStatus = document.getElementById('emailCopyStatus');

if (typeof contactDialog.showModal === 'function') {
  const openContactDialog = event => {
    event.preventDefault();
    emailCopyStatus.textContent = '';
    copyContactEmail.textContent = i18n.t('contact.dialog.copy');
    contactDialog.showModal();
    document.documentElement.classList.add('contact-dialog-open');
  };
  [talkTrigger, emailContactTrigger].forEach(trigger => {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', contactDialog.id);
    trigger.addEventListener('click', openContactDialog);
  });
}

document.getElementById('closeContactDialog').addEventListener('click', () => contactDialog.close());
contactDialog.addEventListener('close', () => {
  document.documentElement.classList.remove('contact-dialog-open');
  talkTrigger.focus({ preventScroll: true });
});
bindDialogBackdropClose(contactDialog);

copyContactEmail.addEventListener('click', async () => {
  copyContactEmail.disabled = true;
  try {
    await navigator.clipboard.writeText(document.getElementById('dialogEmail').textContent.trim());
    if (contactDialog.open) {
      copyContactEmail.textContent = i18n.t('contact.dialog.copied');
      emailCopyStatus.textContent = i18n.t('contact.dialog.copiedStatus');
    }
  } catch {
    if (contactDialog.open) emailCopyStatus.textContent = i18n.t('contact.dialog.copyError');
  } finally {
    copyContactEmail.disabled = false;
  }
});

/* Contact form elements used for submission feedback */
const contactForm = document.getElementById('contactForm');
const formStatus = document.getElementById('formStatus');

/* Submit the contact form without leaving the page and show its current status */
contactForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submitButton = contactForm.querySelector('button[type="submit"]');
  if (submitButton.disabled) return;
  submitButton.disabled = true;
  contactForm.setAttribute('aria-busy', 'true');
  formStatus.classList.remove('is-error');
  formStatus.textContent = i18n.t('contact.form.sending');

  /* Send the form data to the configured Formspree endpoint */
  try {
    const response = await fetch(contactForm.action, {
      method: 'POST', body: new FormData(contactForm), headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('Submission failed');
    contactForm.reset();
    formStatus.textContent = i18n.t('contact.form.success');
  } catch {
    /* Keep the visitor's form content and offer a direct email fallback on failure */
    formStatus.classList.add('is-error');
    formStatus.textContent = i18n.t('contact.form.error');
  } finally {
    /* Re-enable the form after either a successful or failed submission */
    submitButton.disabled = false;
    contactForm.removeAttribute('aria-busy');
  }
});

/* Language switcher (English / Portuguese Brazil) with localStorage persistence. */
function applyLanguage(lang) {
  i18n.apply(lang);
  const label = i18n.t('lang.aria');
  langToggle.setAttribute('aria-label', label);
  langToggle.setAttribute('title', label);
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  navToggle.setAttribute('aria-label', i18n.t(navToggle.getAttribute('aria-expanded') === 'true' ? 'nav.close' : 'nav.open'));
  projectSort.textContent = i18n.t(sortAscending ? 'projects.sortOldest' : 'projects.sortNewest');
  updateShareLabels();
  scheduleScroll();
}

applyLanguage(i18n.getLanguage());
langToggle.hidden = false;
langToggle.addEventListener('click', () => {
  const nextLang = i18n.getLanguage() === 'pt-BR' ? 'en' : 'pt-BR';
  applyLanguage(nextLang);
  try {
    localStorage.setItem('lang', nextLang);
  } catch {
    /* Ignore storage errors in restricted browsing contexts. */
  }
});
