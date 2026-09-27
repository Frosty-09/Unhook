/**
 * Unhook Extension - Content Script
 * Executes at document_start to provide instant zero-flicker distraction-free YouTube experience.
 */

(function () {
  "use strict";

  const SETTINGS_MAP = {
    extension_enabled: "data-unhook-enabled",
    hide_home_feed: "data-hide-home-feed",
    redirect_to_subscriptions: "data-redirect-to-subscriptions",
    redirect_to_playlist: "data-redirect-to-playlist",
    hide_sidebar: "data-hide-sidebar",
    hide_recommended: "data-hide-recommended",
    hide_live_chat: "data-hide-live-chat",
    hide_playlist: "data-hide-playlist",
    full_width_playlist: "data-full-width-playlist",
    hide_fundraiser: "data-hide-fundraiser",
    hide_transcript_chapters: "data-hide-transcript-chapters",
    hide_endscreen_feed: "data-hide-endscreen-feed",
    hide_endscreen_cards: "data-hide-endscreen-cards",
    hide_comments: "data-hide-comments",
    hide_comment_previews: "data-hide-comment-previews",
    hide_mixes: "data-hide-mixes",
    hide_merch: "data-hide-merch",
    hide_video_info: "data-hide-video-info",
    hide_buttons_bar: "data-hide-buttons-bar",
    hide_channel: "data-hide-channel",
    hide_description: "data-hide-description",
    hide_top_header: "data-hide-top-header",
    hide_notifications: "data-hide-notifications",
    hide_search_bar: "data-hide-search-bar",
    hide_voice_search: "data-hide-voice-search",
    hide_create_button: "data-hide-create-button",
    hide_user_avatar: "data-hide-user-avatar",
    hide_inapt_search_results: "data-hide-inapt-search-results",
    hide_explore_trending: "data-hide-explore-trending",
    hide_more_from_youtube: "data-hide-more-from-youtube",
    hide_shorts: "data-hide-shorts",
    hide_subscriptions: "data-hide-subscriptions",
    disable_autoplay: "data-disable-autoplay",
    disable_annotations: "data-disable-annotations",
    show_copy_transcript_button: "data-show-copy-transcript",
    transcript_with_timestamps: "data-transcript-with-timestamps",
  };

  const DEFAULT_SETTINGS = {
    extension_enabled: true,
    hide_home_feed: true,
    redirect_to_subscriptions: false,
    redirect_to_playlist: false,
    custom_playlist_url: "https://www.youtube.com/feed/playlists",
    hide_sidebar: true,
    hide_recommended: true,
    hide_live_chat: true,
    hide_playlist: true,
    full_width_playlist: false,
    hide_fundraiser: true,
    hide_transcript_chapters: true,
    hide_endscreen_feed: true,
    hide_endscreen_cards: true,
    hide_comments: false,
    hide_comment_previews: false,
    hide_mixes: false,
    hide_merch: false,
    hide_video_info: false,
    hide_buttons_bar: false,
    hide_channel: false,
    hide_description: false,
    show_copy_transcript_button: true,
    transcript_with_timestamps: true,
    hide_top_header: false,
    hide_notifications: true,
    hide_search_bar: false,
    hide_voice_search: false,
    hide_create_button: false,
    hide_user_avatar: false,
    hide_inapt_search_results: true,
    hide_explore_trending: false,
    hide_more_from_youtube: true,
    hide_shorts: false,
    hide_subscriptions: false,
    disable_autoplay: true,
    disable_annotations: true,
    playlist_view_mode: "grid",
    custom_css: "",
  };

  let currentSettings = Object.assign({}, DEFAULT_SETTINGS);

  /**
   * Apply settings to the <html> element attributes immediately
   */
  function applyHtmlAttributes(settings) {
    const docEl = document.documentElement;
    if (!docEl) return;

    const isEnabled = settings.extension_enabled !== false;
    docEl.setAttribute("data-unhook-enabled", isEnabled ? "true" : "false");

    if (!isEnabled) {
      removeCustomStyle();
      removePlaylistToolbar();
      removeCopyTranscriptButton();
      return;
    }

    Object.entries(SETTINGS_MAP).forEach(([key, attr]) => {
      if (key === "extension_enabled") return;
      const val = settings[key];
      if (val === true || val === "true") {
        docEl.setAttribute(attr, "true");
      } else {
        docEl.removeAttribute(attr);
      }
    });

    // Set playlist view mode attribute
    const viewMode = settings.playlist_view_mode || "grid";
    docEl.setAttribute("data-playlist-view", viewMode);

    applyCustomCss(settings.custom_css);
    updatePlaylistToolbar(settings);
    setupPlaylistCollapseHandler();
    updateCopyTranscriptButton(settings);
  }

  /**
   * In-Page Playlist Layout Toolbar & Collapse Handler
   */
  function updatePlaylistToolbar(settings) {
    if (!settings.extension_enabled || !settings.full_width_playlist) {
      removePlaylistToolbar();
      return;
    }

    const playlistHeader =
      document.querySelector("ytd-playlist-panel-renderer #header-top-row") ||
      document.querySelector("ytd-playlist-panel-renderer #header-contents") ||
      document.querySelector("ytd-playlist-panel-renderer .header");
    if (!playlistHeader) return;

    let toolbar = document.getElementById("unhook-playlist-toolbar");
    if (!toolbar) {
      toolbar = document.createElement("div");
      toolbar.id = "unhook-playlist-toolbar";
      toolbar.className = "unhook-playlist-toolbar";
      toolbar.innerHTML = `
        <button type="button" class="unhook-toolbar-btn" data-view="grid" title="Cards View">🎴 Cards</button>
        <button type="button" class="unhook-toolbar-btn" data-view="columns" title="Multi-Column View">📑 Columns</button>
        <button type="button" class="unhook-toolbar-btn" data-view="compact_grid" title="Compact View">⊞ Compact</button>
        <button type="button" class="unhook-toolbar-btn" data-view="list" title="List View">☰ List</button>
      `;

      toolbar.querySelectorAll(".unhook-toolbar-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          const targetView = btn.dataset.view;
          if (typeof chrome !== "undefined" && chrome.storage) {
            const storageArea = chrome.storage.sync || chrome.storage.local;
            storageArea.set({ playlist_view_mode: targetView });
          }
          currentSettings.playlist_view_mode = targetView;
          applyHtmlAttributes(currentSettings);
        });
      });

      playlistHeader.appendChild(toolbar);
    }

    const currentView = settings.playlist_view_mode || "grid";
    toolbar.querySelectorAll(".unhook-toolbar-btn").forEach((btn) => {
      if (btn.dataset.view === currentView) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    setupPlaylistCollapseHandler();
  }

  function removePlaylistToolbar() {
    const toolbar = document.getElementById("unhook-playlist-toolbar");
    if (toolbar) toolbar.remove();
  }

  /**
   * Header Click-to-Collapse Handler for Full Width Playlist
   */
  function setupPlaylistCollapseHandler() {
    if (!currentSettings.extension_enabled || !currentSettings.full_width_playlist) return;

    const playlistPanel = document.querySelector("ytd-playlist-panel-renderer");
    if (!playlistPanel) return;

    const header =
      playlistPanel.querySelector("#header-contents") ||
      playlistPanel.querySelector(".header") ||
      playlistPanel.querySelector("#header-top-row");
    if (!header || header.dataset.unhookCollapseBound === "true") return;

    header.dataset.unhookCollapseBound = "true";

    header.addEventListener("click", (e) => {
      // Do not collapse if clicking on view buttons, links, or action buttons (shuffle, loop, menu)
      if (
        e.target.closest("#unhook-playlist-toolbar") ||
        e.target.closest("button:not(#expand-button)") ||
        e.target.closest("a") ||
        e.target.closest("yt-icon-button:not(#expand-button)") ||
        e.target.closest("ytd-menu-renderer")
      ) {
        return;
      }

      const isCollapsed =
        playlistPanel.hasAttribute("collapsed") ||
        playlistPanel.classList.contains("collapsed") ||
        playlistPanel.getAttribute("data-collapsed") === "true";

      if (isCollapsed) {
        playlistPanel.removeAttribute("collapsed");
        playlistPanel.classList.remove("collapsed");
        playlistPanel.setAttribute("data-collapsed", "false");
      } else {
        playlistPanel.setAttribute("collapsed", "");
        playlistPanel.classList.add("collapsed");
        playlistPanel.setAttribute("data-collapsed", "true");
      }

      // Also trigger YouTube's native expand button if present
      const nativeExpandBtn =
        playlistPanel.querySelector("#expand-button") ||
        playlistPanel.querySelector('button[aria-label="Collapse"]') ||
        playlistPanel.querySelector('button[aria-label="Expand"]') ||
        playlistPanel.querySelector('yt-icon-button[aria-label*="ollapse"]') ||
        playlistPanel.querySelector('yt-icon-button[aria-label*="xpand"]');

      if (nativeExpandBtn && !e.target.closest("#expand-button")) {
        try {
          nativeExpandBtn.click();
        } catch (err) {}
      }
    });
  }

  /**
   * Custom CSS Injection
   */
  function applyCustomCss(css) {
    let styleEl = document.getElementById("unhook-custom-style");
    if (!css || !css.trim()) {
      if (styleEl) styleEl.remove();
      return;
    }

    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "unhook-custom-style";
      (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = css;
  }

  function removeCustomStyle() {
    const styleEl = document.getElementById("unhook-custom-style");
    if (styleEl) styleEl.remove();
  }

  // --------------------------------------------------------------------------
  // Copy Transcript Feature
  // --------------------------------------------------------------------------
  const TRANSCRIPT_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19 2h-14c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 18H5V4h14v16zM7 6h10v2H7V6zm0 4h10v2H7v-2zm0 4h7v2H7v-2z"/></svg>`;
  const CHECK_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/></svg>`;
  const ALERT_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>`;
  const CHEVRON_ICON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M7 10l5 5 5-5z"/></svg>`;

  let isExtractingTranscript = false;

  /**
   * In-Page Copy Transcript Button Component
   */
  function updateCopyTranscriptButton(settings) {
    const isWatch =
      window.location.pathname.startsWith("/watch") ||
      window.location.pathname.startsWith("/live");

    if (
      !isWatch ||
      settings.extension_enabled === false ||
      settings.show_copy_transcript_button === false
    ) {
      removeCopyTranscriptButton();
      return;
    }

    const actionsBar =
      document.querySelector("ytd-watch-metadata #actions #top-level-buttons-computed") ||
      document.querySelector("ytd-watch-metadata #top-level-buttons-computed") ||
      document.querySelector("#actions-inner #top-level-buttons-computed") ||
      document.querySelector("#top-level-buttons-computed") ||
      document.querySelector("ytd-menu-renderer #top-level-buttons-computed") ||
      document.querySelector("ytd-watch-metadata #actions-inner") ||
      document.querySelector("ytd-watch-metadata #actions");

    if (!actionsBar) return;

    let container = document.getElementById("unhook-transcript-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "unhook-transcript-container";
      container.className = "unhook-transcript-container";
      container.innerHTML = `
        <div class="unhook-transcript-btn-group">
          <button type="button" class="unhook-transcript-main-btn" id="unhook-transcript-main-btn" title="Copy video transcript to clipboard">
            ${TRANSCRIPT_ICON}
            <span class="unhook-transcript-text">Copy Transcript</span>
          </button>
          <button type="button" class="unhook-transcript-dropdown-btn" id="unhook-transcript-dropdown-btn" title="Transcript format options">
            ${CHEVRON_ICON}
          </button>
        </div>
        <div class="unhook-transcript-menu" id="unhook-transcript-menu">
          <div class="unhook-transcript-menu-item" data-format="timestamps">
            <span class="unhook-transcript-menu-check" id="check-timestamps">✓</span>
            <span>With Timestamps (0:00 Text)</span>
          </div>
          <div class="unhook-transcript-menu-item" data-format="plain">
            <span class="unhook-transcript-menu-check" id="check-plain"></span>
            <span>Plain Text Only</span>
          </div>
        </div>
      `;

      updateMenuCheckmarks(container, settings.transcript_with_timestamps !== false);

      // Event listener: Main copy button
      const mainBtn = container.querySelector("#unhook-transcript-main-btn");
      if (mainBtn) {
        mainBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          closeTranscriptMenu();
          handleCopyTranscriptClick();
        });
      }

      // Event listener: Dropdown toggle
      const dropdownBtn = container.querySelector("#unhook-transcript-dropdown-btn");
      const menu = container.querySelector("#unhook-transcript-menu");
      if (dropdownBtn && menu) {
        dropdownBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          menu.classList.toggle("show");
        });
      }

      // Event listener: Format options
      const menuItems = container.querySelectorAll(".unhook-transcript-menu-item");
      menuItems.forEach((item) => {
        item.addEventListener("click", (e) => {
          e.stopPropagation();
          const format = item.dataset.format;
          const withTimestamps = format === "timestamps";
          currentSettings.transcript_with_timestamps = withTimestamps;

          if (typeof chrome !== "undefined" && chrome.storage) {
            const storageArea = chrome.storage.sync || chrome.storage.local;
            storageArea.set({ transcript_with_timestamps: withTimestamps });
          }

          updateMenuCheckmarks(container, withTimestamps);
          closeTranscriptMenu();
          showToast(
            withTimestamps
              ? "Format set: With Timestamps"
              : "Format set: Plain Text Only",
            2000
          );
        });
      });

      // Insert container into actions bar (before overflow button if exists, or append)
      const overflowBtn = actionsBar.querySelector("ytd-button-renderer:last-child, yt-icon-button#button");
      if (overflowBtn && overflowBtn.parentNode === actionsBar) {
        actionsBar.insertBefore(container, overflowBtn);
      } else {
        actionsBar.appendChild(container);
      }
    } else {
      updateMenuCheckmarks(container, settings.transcript_with_timestamps !== false);
    }
  }

  function updateMenuCheckmarks(container, withTimestamps) {
    if (!container) return;
    const checkTs = container.querySelector("#check-timestamps");
    const checkPl = container.querySelector("#check-plain");
    if (checkTs) checkTs.textContent = withTimestamps ? "✓" : "";
    if (checkPl) checkPl.textContent = withTimestamps ? "" : "✓";
  }

  function closeTranscriptMenu() {
    const menu = document.getElementById("unhook-transcript-menu");
    if (menu) menu.classList.remove("show");
  }

  // Close dropdown menu when clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#unhook-transcript-container")) {
      closeTranscriptMenu();
    }
  });

  function removeCopyTranscriptButton() {
    const container = document.getElementById("unhook-transcript-container");
    if (container) container.remove();
    closeTranscriptMenu();
  }

  /**
   * Extract Video Transcript from YouTube's DOM
   */
  async function extractVideoTranscript() {
    // 1. Check if segments are already in DOM
    let segments = Array.from(
      document.querySelectorAll(
        "transcript-segment-view-model, ytd-transcript-segment-renderer"
      )
    );

    if (segments.length === 0) {
      // 2. Trigger YouTube's transcript panel loader
      // Method A: Check for visible or description "Show transcript" button
      let transcriptBtn = document.querySelector(
        'ytd-video-description-transcript-section-renderer button, button[aria-label="Show transcript"], button[aria-label="Transcript"]'
      );

      if (!transcriptBtn) {
        // Expand description to reveal transcript section if collapsed
        const expandBtn = document.querySelector(
          "#description-inline-expander #expand, #expand tp-yt-paper-button, tp-yt-paper-button#expand, ytd-text-inline-expander #expand"
        );
        if (expandBtn && expandBtn.offsetParent !== null) {
          try {
            expandBtn.click();
          } catch (e) {}
          await new Promise((r) => setTimeout(r, 120));
        }

        transcriptBtn = document.querySelector(
          'ytd-video-description-transcript-section-renderer button, button[aria-label="Show transcript"], ytd-button-renderer[aria-label*="transcript" i] button'
        );
      }

      // Method B: Check overflow action menu (...)
      if (!transcriptBtn) {
        const overflowBtn = document.querySelector(
          'ytd-watch-metadata ytd-menu-renderer yt-icon-button#button, ytd-menu-renderer #top-level-buttons-computed + ytd-button-renderer yt-icon-button, ytd-watch-metadata button[aria-label="More actions"], button[aria-label="More actions"]'
        );
        if (overflowBtn) {
          try {
            overflowBtn.click();
            await new Promise((r) => setTimeout(r, 150));
            const menuItems = Array.from(
              document.querySelectorAll(
                "ytd-menu-service-item-renderer, ytd-menu-navigation-item-renderer, tp-yt-paper-item"
              )
            );
            const transcriptMenuItem = menuItems.find((item) =>
              (item.textContent || "").toLowerCase().includes("transcript")
            );
            if (transcriptMenuItem) {
              transcriptMenuItem.click();
            } else {
              document.body.click(); // dismiss menu
            }
          } catch (e) {}
        }
      } else {
        try {
          transcriptBtn.click();
        } catch (e) {}
      }

      // 3. Poll for segments to appear in DOM (up to 3.5s)
      const startTime = Date.now();
      while (Date.now() - startTime < 3500) {
        segments = Array.from(
          document.querySelectorAll(
            "transcript-segment-view-model, ytd-transcript-segment-renderer"
          )
        );
        if (segments.length > 0) break;
        await new Promise((r) => setTimeout(r, 80));
      }
    }

    if (segments.length === 0) return null;

    // 4. Parse segments
    const results = [];
    for (const seg of segments) {
      const timeEl = seg.querySelector(
        '.ytwTranscriptSegmentViewModelTimestamp, .segment-timestamp, [class*="Timestamp"]'
      );
      const textEl = seg.querySelector(
        '.ytAttributedStringHost, .segment-text, [class*="SegmentText"], span[role="text"]'
      );

      const time = timeEl ? timeEl.textContent.trim() : "";
      const text = textEl
        ? textEl.textContent.trim().replace(/\s+/g, " ")
        : "";

      if (text) {
        results.push({ time, text });
      }
    }

    return results.length > 0 ? results : null;
  }

  function formatTranscript(segments, withTimestamps) {
    if (!segments || segments.length === 0) return "";
    if (withTimestamps) {
      return segments
        .map((s) => (s.time ? `${s.time}  ${s.text}` : s.text))
        .join("\n");
    } else {
      return segments.map((s) => s.text).join("\n");
    }
  }

  async function copyToClipboard(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {}

    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.top = "-9999px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const success = document.execCommand("copy");
      document.body.removeChild(textarea);
      return success;
    } catch (e) {
      return false;
    }
  }

  function showToast(message, duration = 2500) {
    let toast = document.getElementById("unhook-toast-notification");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "unhook-toast-notification";
      toast.className = "unhook-toast-notification";
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toast._hideTimeout);
    toast._hideTimeout = setTimeout(() => {
      toast.classList.remove("show");
    }, duration);
  }

  async function handleCopyTranscriptClick() {
    if (isExtractingTranscript) return;
    isExtractingTranscript = true;

    const btnGroup = document.querySelector(
      "#unhook-transcript-container .unhook-transcript-btn-group"
    );
    const mainBtn = document.getElementById("unhook-transcript-main-btn");
    if (!mainBtn || !btnGroup) {
      isExtractingTranscript = false;
      return;
    }

    btnGroup.classList.remove("success", "error");
    btnGroup.classList.add("loading");
    mainBtn.innerHTML = `<span class="unhook-transcript-spinner"></span><span class="unhook-transcript-text">Fetching...</span>`;

    try {
      const segments = await extractVideoTranscript();
      if (!segments || segments.length === 0) {
        btnGroup.classList.remove("loading");
        btnGroup.classList.add("error");
        mainBtn.innerHTML = `${ALERT_ICON}<span class="unhook-transcript-text">No Transcript</span>`;
        showToast("No transcript available for this video", 3000);

        setTimeout(() => {
          btnGroup.classList.remove("error");
          mainBtn.innerHTML = `${TRANSCRIPT_ICON}<span class="unhook-transcript-text">Copy Transcript</span>`;
          isExtractingTranscript = false;
        }, 2500);
        return;
      }

      const withTimestamps = currentSettings.transcript_with_timestamps !== false;
      const formattedText = formatTranscript(segments, withTimestamps);
      const success = await copyToClipboard(formattedText);

      if (success) {
        btnGroup.classList.remove("loading");
        btnGroup.classList.add("success");
        mainBtn.innerHTML = `${CHECK_ICON}<span class="unhook-transcript-text">Copied!</span>`;
        showToast(
          `Copied ${segments.length} lines of transcript to clipboard!`,
          2500
        );

        setTimeout(() => {
          btnGroup.classList.remove("success");
          mainBtn.innerHTML = `${TRANSCRIPT_ICON}<span class="unhook-transcript-text">Copy Transcript</span>`;
          isExtractingTranscript = false;
        }, 2500);
      } else {
        throw new Error("Clipboard copy failed");
      }
    } catch (err) {
      btnGroup.classList.remove("loading");
      btnGroup.classList.add("error");
      mainBtn.innerHTML = `${ALERT_ICON}<span class="unhook-transcript-text">Copy Failed</span>`;
      showToast("Failed to copy transcript", 2500);

      setTimeout(() => {
        btnGroup.classList.remove("error");
        mainBtn.innerHTML = `${TRANSCRIPT_ICON}<span class="unhook-transcript-text">Copy Transcript</span>`;
        isExtractingTranscript = false;
      }, 2500);
    }
  }

  /**
   * Handle Navigation & Redirects (SPA friendly)
   */
  function handleNavigation() {
    if (currentSettings.extension_enabled === false) return;

    const path = window.location.pathname;
    const search = window.location.search;

    // 1. Home feed redirect to subscriptions or playlist
    if (path === "/" || path === "/index") {
      if (
        !search ||
        search === "?" ||
        search.startsWith("?pbjreload") ||
        search.startsWith("?app=desktop")
      ) {
        if (currentSettings.redirect_to_subscriptions) {
          window.location.replace("/feed/subscriptions");
          return;
        } else if (currentSettings.redirect_to_playlist) {
          const target =
            currentSettings.custom_playlist_url &&
            currentSettings.custom_playlist_url.trim()
              ? currentSettings.custom_playlist_url.trim()
              : "/feed/playlists";
          window.location.replace(target);
          return;
        }
      }
    }

    // 2. Shorts redirect to standard watch page
    if (currentSettings.hide_shorts && path.startsWith("/shorts/")) {
      const videoId = path.replace("/shorts/", "").split("?")[0].split("/")[0];
      if (videoId) {
        window.location.replace(`/watch?v=${videoId}`);
        return;
      }
    }

    // 3. Autoplay disabling check
    if (currentSettings.disable_autoplay) {
      enforceDisableAutoplay();
    }

    // 4. Update Copy Transcript button on watch pages
    if (path.startsWith("/watch") || path.startsWith("/live")) {
      updateCopyTranscriptButton(currentSettings);
    } else {
      removeCopyTranscriptButton();
    }
  }

  /**
   * Disable Autoplay on player
   */
  function enforceDisableAutoplay() {
    if (
      currentSettings.extension_enabled === false ||
      !currentSettings.disable_autoplay
    )
      return;

    // Try finding the autoplay button in player
    const autoplayBtn = document.querySelector(
      '.ytp-autonav-toggle-button[aria-checked="true"], button[data-tooltip-target-id="ytp-autonav-toggle-button"][aria-checked="true"]',
    );
    if (autoplayBtn) {
      autoplayBtn.click();
    }

    // Try finding YouTube player instance if accessible
    try {
      const player =
        document.getElementById("movie_player") ||
        document.querySelector(".html5-video-player");
      if (player && typeof player.setAutonavState === "function") {
        player.setAutonavState(1); // 1 = off, 2 = on
      }
    } catch (e) {
      // Ignore security isolation
    }
  }

  /**
   * Initialize settings from chrome.storage
   */
  function init() {
    // Apply immediate defaults to eliminate any flash of content
    applyHtmlAttributes(DEFAULT_SETTINGS);

    if (typeof chrome !== "undefined" && chrome.storage) {
      const storageArea = chrome.storage.sync || chrome.storage.local;
      storageArea.get(DEFAULT_SETTINGS, (items) => {
        if (chrome.runtime.lastError) {
          if (chrome.storage.local) {
            chrome.storage.local.get(DEFAULT_SETTINGS, (fallbackItems) => {
              currentSettings = Object.assign(
                {},
                DEFAULT_SETTINGS,
                fallbackItems,
              );
              applyHtmlAttributes(currentSettings);
              handleNavigation();
            });
          }
          return;
        }
        currentSettings = Object.assign({}, DEFAULT_SETTINGS, items);
        applyHtmlAttributes(currentSettings);
        handleNavigation();
      });

      // Listen for runtime storage changes from popup or options
      chrome.storage.onChanged.addListener((changes, areaName) => {
        let changed = false;
        for (const [key, change] of Object.entries(changes)) {
          if (currentSettings[key] !== change.newValue) {
            currentSettings[key] = change.newValue;
            changed = true;
          }
        }
        if (changed) {
          applyHtmlAttributes(currentSettings);
          handleNavigation();
        }
      });
    }

    // Listen to YouTube SPA navigation events
    window.addEventListener("yt-navigate-finish", handleNavigation);
    window.addEventListener("yt-page-data-updated", handleNavigation);
    window.addEventListener("spfdone", handleNavigation);
    window.addEventListener("popstate", handleNavigation);

    // Periodically enforce autoplay check after page load
    document.addEventListener("DOMContentLoaded", () => {
      handleNavigation();
      setTimeout(enforceDisableAutoplay, 1200);
      setTimeout(enforceDisableAutoplay, 3000);
    });

    // Observer for late-rendered elements
    const observer = new MutationObserver(() => {
      if (
        currentSettings.extension_enabled &&
        currentSettings.disable_autoplay
      ) {
        const autoplayActive = document.querySelector(
          '.ytp-autonav-toggle-button[aria-checked="true"]',
        );
        if (autoplayActive) {
          autoplayActive.click();
        }
      }

      if (
        currentSettings.extension_enabled &&
        currentSettings.show_copy_transcript_button !== false &&
        (window.location.pathname.startsWith("/watch") ||
          window.location.pathname.startsWith("/live"))
      ) {
        if (!document.getElementById("unhook-transcript-container")) {
          updateCopyTranscriptButton(currentSettings);
        }
      }
    });

    // Start observing when body exists
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    } else {
      document.addEventListener("DOMContentLoaded", () => {
        if (document.body) {
          observer.observe(document.body, { childList: true, subtree: true });
        }
      });
    }
  }

  init();
})();
