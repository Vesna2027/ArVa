const header = document.querySelector(".site-header");
const year = document.getElementById("year");

if (year) {
  year.textContent = String(new Date().getFullYear());
}

const onScroll = () => {
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 24);
};

onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

const revealItems = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
  );

  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

const contactPop = document.querySelector("[data-contact]");
const contactWhatsapp = document.querySelector("[data-contact-whatsapp]");
const contactTelegram = document.querySelector("[data-contact-telegram]");
const CONTACT_TITLE = "Напишите — помогу подобрать";
const CONTACT_LEAD = "Расскажу, что есть в наличии, и помогу выбрать украшение под ваше настроение.";
let contactOpener = null;

function closeContact() {
  if (!contactPop || contactPop.hidden) return;
  contactPop.hidden = true;
  document.body.classList.remove("contact-open");
  const title = document.getElementById("contact-pop-title");
  const lead = contactPop.querySelector(".contact-pop__lead");
  if (title) title.textContent = CONTACT_TITLE;
  if (lead) lead.textContent = CONTACT_LEAD;
  if (contactOpener && typeof contactOpener.focus === "function") {
    contactOpener.focus();
  }
}

async function fillContactLinks() {
  if (typeof arvaReadSettings !== "function") return;
  try {
    const settings = await arvaReadSettings();
    if (contactWhatsapp) {
      if (settings.whatsapp) {
        contactWhatsapp.href = "https://wa.me/" + settings.whatsapp;
        contactWhatsapp.hidden = false;
      } else {
        contactWhatsapp.removeAttribute("href");
        contactWhatsapp.hidden = true;
      }
    }
    if (contactTelegram) {
      if (settings.telegram) {
        contactTelegram.href = "https://t.me/" + settings.telegram;
        contactTelegram.hidden = false;
      } else {
        contactTelegram.removeAttribute("href");
        contactTelegram.hidden = true;
      }
    }
  } catch {
    /* Instagram остаётся, мессенджеры подставятся при следующей попытке */
  }
}

function openContact(opener) {
  if (!contactPop) return;
  contactOpener = opener || document.querySelector("[data-contact-open]");
  contactPop.hidden = false;
  document.body.classList.add("contact-open");
  fillContactLinks();
  window.setTimeout(() => {
    contactPop.querySelector(".contact-pop__panel a, .contact-pop__close")?.focus();
  }, 30);
}

document.querySelectorAll("[data-contact-open]").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    openContact(link);
  });
});

document.querySelectorAll("[data-contact-close]").forEach((button) => {
  button.addEventListener("click", closeContact);
});

const fitPop = document.querySelector("[data-fit]");
let fitOpener = null;

function fitKindFromCategory(text) {
  const value = String(text || "").trim().toLowerCase();
  if (value.includes("браслет")) return "bracelet";
  if (value.includes("чокер")) return "choker";
  if (value.includes("анклет")) return "anklet";
  return "";
}

function showFitKind(kind) {
  if (!fitPop) return;
  const selected = String(kind || "");
  const reading = Boolean(selected);
  fitPop.classList.toggle("is-reading", reading);
  const kinds = fitPop.querySelector(".fit-pop__kinds");
  const back = fitPop.querySelector("[data-fit-back]");
  if (kinds) kinds.hidden = reading;
  if (back) back.hidden = !reading;
  fitPop.querySelectorAll("[data-fit-kind]").forEach((button) => {
    const on = button.getAttribute("data-fit-kind") === selected;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-selected", on ? "true" : "false");
    button.tabIndex = on || !selected ? 0 : -1;
  });
  fitPop.querySelectorAll("[data-fit-guide]").forEach((guide) => {
    guide.hidden = guide.getAttribute("data-fit-guide") !== selected;
  });
  const panel = fitPop.querySelector(".fit-pop__panel");
  if (panel) panel.scrollTop = 0;
}

function closeFit() {
  if (!fitPop || fitPop.hidden) return;
  fitPop.hidden = true;
  document.body.classList.remove("fit-open");
  showFitKind("");
  if (fitOpener && typeof fitOpener.focus === "function") {
    fitOpener.focus();
  }
}

function openFit(opener, kind) {
  if (!fitPop) return;
  closeContact();
  fitOpener = opener || document.querySelector("[data-fit-open]");
  let pick = String(kind || "");
  if (!pick && opener && opener.closest("[data-product-view]")) {
    pick = fitKindFromCategory(document.querySelector("[data-product-category]")?.textContent);
  }
  showFitKind(pick);
  fitPop.hidden = false;
  document.body.classList.add("fit-open");
  window.setTimeout(() => {
    const focus = pick
      ? fitPop.querySelector("[data-fit-back]")
      : fitPop.querySelector("[data-fit-kind]");
    (focus || fitPop.querySelector(".fit-pop__close"))?.focus();
  }, 30);
}

document.querySelectorAll("[data-fit-open]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    openFit(button);
  });
});

document.querySelectorAll("[data-fit-kind]").forEach((button) => {
  button.addEventListener("click", () => {
    showFitKind(button.getAttribute("data-fit-kind"));
    window.setTimeout(() => {
      fitPop.querySelector("[data-fit-back]")?.focus();
    }, 30);
  });
});

document.querySelector("[data-fit-back]")?.addEventListener("click", () => {
  showFitKind("");
  window.setTimeout(() => {
    fitPop.querySelector("[data-fit-kind]")?.focus();
  }, 30);
});

document.querySelectorAll("[data-fit-close]").forEach((button) => {
  button.addEventListener("click", closeFit);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (fitPop && !fitPop.hidden) {
    if (fitPop.classList.contains("is-reading")) {
      showFitKind("");
      window.setTimeout(() => {
        fitPop.querySelector("[data-fit-kind]")?.focus();
      }, 30);
      return;
    }
    closeFit();
    return;
  }
  closeContact();
});

if (location.hash === "#contact") {
  history.replaceState(null, "", location.pathname + location.search);
  openContact();
}

if (location.hash === "#fit" || location.hash === "#size") {
  history.replaceState(null, "", location.pathname + location.search);
  openFit();
}
