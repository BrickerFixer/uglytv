// Import the scheduler class from our new file.
// This allows us to keep the UI logic separate from the content logic.
import { BroadcastScheduler } from './broadcast.js';
import { AudioEngine } from './audio-engine.js';

document.addEventListener('DOMContentLoaded', () => {

    // --- Create and Initialize the Audio Engine ---
    const audioEngine = new AudioEngine();
    // Pre-load the sounds as soon as the page is ready.
    audioEngine.loadSound('navigate', 'assets/navigate.mp3');
    audioEngine.loadSound('select', 'assets/select.mp3');
    // --- DOM Elements ---
    const standbyLight = document.getElementById('standby-light');
    const startupScreen = document.getElementById('startup-screen');
    const startupSound = document.getElementById('startup-sound');
    const tvScreen = document.getElementById('tv-screen');
    const channelInfoBanner = document.getElementById('channel-info-banner');
    const channelLogo = document.getElementById('channel-logo');
    const settingsMenu = document.getElementById('settings-menu');
    const menuItems = document.querySelectorAll('.menu-item');
    const navigateSound = document.getElementById('navigate-sound');
    const selectSound = document.getElementById('select-sound');
    const volumeOverlay = document.getElementById('volume-overlay');
    const volumeIconSpeaker = document.getElementById('volume-icon-speaker');
    const volumeIconMute = document.getElementById('volume-icon-mute');
    const volumeGaugeFill = document.getElementById('volume-gauge-fill');
    const volumePercentage = document.getElementById('volume-percentage');

    // Content containers managed by the scheduler
    const tvVideo = document.getElementById('tv-video');
    const youtubeContainer = document.getElementById('youtube-container');
    const htmlContainer = document.getElementById('html-container');

    // --- State Variables ---
    let isTvOn = false;
    let isMenuOpen = false;
    let currentMenuIndex = 0;
    let volumeTimer = null;
    
    // --- Settings State ---
    const settings = {
        showChannelLogo: true,
        showInfoBanner: true,
    };

    // --- Scheduler Instance ---
    // We declare it here but initialize it later, once the YouTube API is ready.
    let scheduler;

    // --- Initial Setup ---
    tvVideo.volume = 0.5;
    tvVideo.muted = true; // Start muted until the user "turns on" the TV.

    // This special function is called by the YouTube API script once it has loaded.
    // All code that depends on the YouTube Player API must go inside here.
    window.onYouTubeIframeAPIReady = function() {
        console.log("YouTube API is ready.");
        // Now we can safely create our scheduler which creates a YT.Player
        scheduler = new BroadcastScheduler(tvVideo, youtubeContainer, htmlContainer);
        scheduler.init();
    };

    // --- Power On Functionality ---
    standbyLight.addEventListener('click', () => {
        // Do not turn on if already on, or if the scheduler isn't ready yet.
        if (isTvOn || !scheduler) return;
        isTvOn = true;
        audioEngine.unlock();

        standbyLight.style.opacity = '0';
        standbyLight.style.pointerEvents = 'none';
        
        // Unmute the HTML video and the YouTube player.
        tvVideo.muted = false;
        if(scheduler.ytPlayer && scheduler.ytPlayer.unMute) {
            scheduler.ytPlayer.unMute();
        }
        updateVolumeUI(); 

        startupSound.play();
        startupScreen.classList.add('visible');

        setTimeout(() => {
            startupScreen.classList.remove('visible');
            setTimeout(() => {
                tvScreen.classList.add('visible');
                
                // CRITICAL CHANGE: Instead of playing one video, we start the broadcast schedule.
                scheduler.start(); 
                
                if (settings.showChannelLogo) {
                    channelLogo.classList.add('visible');
                }
                showInfoBanner();
            }, 100);
        }, 2000);
    });

    // --- Show Info Banner ---
    function showInfoBanner() {
        if (settings.showInfoBanner) {
            channelInfoBanner.classList.add('visible');
        }
        setTimeout(() => {
            channelInfoBanner.classList.remove('visible');
        }, 3500);
    }

    // --- Keyboard Event Listener ---
    document.addEventListener('keydown', (e) => {
        if (!isTvOn) return;

        // If the menu is open, its controls take absolute priority.
        if (isMenuOpen) {
            if (e.key === '`') toggleMenu();
            e.preventDefault();
            handleMenuNavigation(e.key);
            return; // Stop processing so global keys don't fire.
        }

        // Global TV controls (only run if the menu is closed)
        switch (e.key) {
            case '`':
                toggleMenu();
                break;
            case '+':
            case '=':
                e.preventDefault();
                changeVolume(0.1);
                break;
            case '-':
            case '_':
                e.preventDefault();
                changeVolume(-0.1);
                break;
            case 'm':
            case 'M':
                e.preventDefault();
                toggleMute();
                break;
        }
    });

    // --- Volume Control Logic (Updated for Scheduler) ---
    function changeVolume(amount) {
        if (!scheduler) return;

        // Unmute both players if user changes volume
        tvVideo.muted = false;
        if (scheduler.ytPlayer && scheduler.ytPlayer.isMuted) {
             scheduler.ytPlayer.unMute();
        }

        let newVolume = tvVideo.volume + amount;
        tvVideo.volume = Math.max(0, Math.min(1, newVolume)); // Clamp between 0.0 and 1.0
        
        // Also set volume on the YouTube player (API uses 0-100 scale)
        if (scheduler.ytPlayer && scheduler.ytPlayer.setVolume) {
            scheduler.ytPlayer.setVolume(tvVideo.volume * 100);
        }
        
        updateVolumeUI();
        showVolumeOverlay();
    }

    function toggleMute() {
        if (!scheduler) return;
        tvVideo.muted = !tvVideo.muted;

        // Also mute/unmute the YouTube player
        if (scheduler.ytPlayer) {
            if (tvVideo.muted) scheduler.ytPlayer.mute();
            else scheduler.ytPlayer.unMute();
        }

        updateVolumeUI();
        showVolumeOverlay();
    }
    
    function updateVolumeUI() {
        const isEffectivelyMuted = tvVideo.muted || tvVideo.volume === 0;

        if (isEffectivelyMuted) {
            volumeIconSpeaker.style.display = 'none';
            volumeIconMute.style.display = 'block';
            volumeGaugeFill.style.width = '0%';
            volumePercentage.textContent = 'Muted';
        } else {
            volumeIconSpeaker.style.display = 'block';
            volumeIconMute.style.display = 'none';
            const percentage = Math.round(tvVideo.volume * 100);
            volumeGaugeFill.style.width = `${percentage}%`;
            volumePercentage.textContent = `${percentage}%`;
        }
    }

    function showVolumeOverlay() {
        if (volumeTimer) clearTimeout(volumeTimer);
        volumeOverlay.classList.add('visible');
        volumeTimer = setTimeout(() => {
            volumeOverlay.classList.remove('visible');
        }, 2500);
    }

    // --- Menu Logic (Unchanged) ---
    function toggleMenu() {
        isMenuOpen = !isMenuOpen;
        settingsMenu.classList.toggle('open');
        if(isMenuOpen) {
            currentMenuIndex = 0;
            updateMenuSelection();
        }
    }

    function handleMenuNavigation(key) {
        if (key === 'ArrowUp') {
            audioEngine.playSound('navigate');
            currentMenuIndex = (currentMenuIndex > 0) ? currentMenuIndex - 1 : menuItems.length - 1;
        } else if (key === 'ArrowDown') {
            audioEngine.playSound('navigate');
            currentMenuIndex = (currentMenuIndex < menuItems.length - 1) ? currentMenuIndex + 1 : 0;
        } else if (key === 'Enter') {
            audioEngine.playSound('select');
            selectMenuItem();
        }
        updateMenuSelection();
    }

    function updateMenuSelection() {
        menuItems.forEach((item, index) => {
            item.classList.toggle('selected', index === currentMenuIndex);
        });
    }

    function selectMenuItem() {
        const selectedItem = menuItems[currentMenuIndex];
        const action = selectedItem.dataset.action;

        switch(action) {
            case 'toggle-channel-logo':
                settings.showChannelLogo = !settings.showChannelLogo;
                document.getElementById('logo-status').textContent = settings.showChannelLogo ? 'On' : 'Off';
                channelLogo.classList.toggle('visible', settings.showChannelLogo);
                break;
            case 'toggle-info-banner':
                settings.showInfoBanner = !settings.showInfoBanner;
                document.getElementById('banner-status').textContent = settings.showInfoBanner ? 'On' : 'Off';
                break;
            case 'change-theme':
                alert("Theme changing is not yet implemented!");
                break;
            case 'close-menu':
                 toggleMenu();
                 break;
        }
    }
});