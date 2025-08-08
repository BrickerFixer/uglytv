/*
* =========================================
* TV Broadcast Scheduler (v2.0 - Command-Based)
* =========================================
* This script builds a master playlist by processing a schedule of "blocks".
* Each block contains "commands" that dictate how content is selected and ordered.
*/

// --- CONTENT & SCHEDULE DEFINITION ---

const contentLibrary = {
    // Define reusable content lists. This helps keep the blocks clean.
    main_ads_playlist: [
        { source: 'B2UdIaO6O5c' }, // Samsung Ad
        { source: 'NLQA_F6O4d0' }, // Apple Ad
        { source: 'nmB-IyIX3pM' }, // Google Ad
        { source: 'uqSSQ0cE6d4' }, // Microsoft Ad
        { source: 'GqhwUNJmY9o' },
        { source: '-HfN5lzaQnk' },
        { source: 'QivNoyfqiCw' },
        { source: 'ih5WcseoT5Y' },
        { source: 'BKSmW6TI5kU' }
    ]
};

const contentBlocks = {
    stationId: {
        commands: [
            {
                command: 'play_sequential',
                type: 'html',
                items: [
                    { source: 'assets/clock.html', duration: 2000 }
                ]
            }
        ]
    },
    adBlock: {
        commands: [
            {
                command: 'play_sequential',
                type: 'local',
                items: [ { source: 'assets/ad_intro.mp4' } ]
            },
            {
                command: 'play_random',
                count: 3,
                type: 'youtube',
                items: contentLibrary.main_ads_playlist // Use the predefined list
            },
            {
                command: 'play_sequential',
                type: 'local',
                items: [ { source: 'assets/ad_outro.mp4' } ]
            }
        ]
    }
};

const dailySchedule = [
    'stationId',
    'adBlock',
];

// --- SCHEDULER CLASS ---

export class BroadcastScheduler {
    constructor(videoElement, youtubeContainer, htmlContainer) {
        // ... (constructor remains the same)
        this.videoElement = videoElement;
        this.youtubeContainer = youtubeContainer;
        this.htmlContainer = htmlContainer;
        this.masterPlaylist = [];
        this.currentIndex = 0;
        this.ytPlayer = null;
        this.playNext = this.playNext.bind(this);
        this.onVideoEnded = this.onVideoEnded.bind(this);
        this.onPlayerStateChange = this.onPlayerStateChange.bind(this);
    }

    init() {
        this.buildMasterPlaylist();
        this.videoElement.addEventListener('ended', this.onVideoEnded);
        this.setupYouTubePlayer();
        console.log("Broadcast Scheduler Initialized. Master playlist generated:", this.masterPlaylist);
    }

    // --- Playlist Building (The New Core Logic) ---
    buildMasterPlaylist() {
        this.masterPlaylist = [];
        dailySchedule.forEach(blockName => {
            const block = contentBlocks[blockName];
            if (!block || !block.commands) return;

            // Process each command within the block
            block.commands.forEach(cmd => {
                let itemsToAdd = [];
                const sourceItems = [...cmd.items]; // Make a mutable copy

                switch (cmd.command) {
                    case 'play_sequential':
                        itemsToAdd = sourceItems;
                        break;

                    case 'play_random':
                        // Fisher-Yates shuffle
                        for (let i = sourceItems.length - 1; i > 0; i--) {
                            const j = Math.floor(Math.random() * (i + 1));
                            [sourceItems[i], sourceItems[j]] = [sourceItems[j], sourceItems[i]];
                        }
                        itemsToAdd = sourceItems.slice(0, cmd.count || 1);
                        break;
                    
                    case 'play_one': // Alias for picking 1 random
                        if(sourceItems.length > 0) {
                            const randomIndex = Math.floor(Math.random() * sourceItems.length);
                            itemsToAdd = [sourceItems[randomIndex]];
                        }
                        break;
                }

                // Add the processed items to the master playlist, injecting the command's type
                itemsToAdd.forEach(item => {
                    this.masterPlaylist.push({ ...item, type: cmd.type });
                });
            });
        });
    }

    // --- Playback Control (This part remains IDENTICAL to before) ---
    start() {
        this.currentIndex = 0;
        this.playCurrentItem();
    }
    playNext() {
        this.currentIndex++;
        if (this.currentIndex >= this.masterPlaylist.length) {
            this.currentIndex = 0; // Loop schedule
        }
        this.playCurrentItem();
    }
    playCurrentItem() {
        const item = this.masterPlaylist[this.currentIndex];
        if (!item) { console.error("End of playlist."); return; }
        this.videoElement.style.display = 'none';
        this.youtubeContainer.style.display = 'none';
        this.htmlContainer.style.display = 'none';
        switch (item.type) {
            case 'local':
                this.videoElement.style.display = 'block';
                this.videoElement.src = item.source;
                this.videoElement.play();
                break;
            case 'youtube':
                this.youtubeContainer.style.display = 'block';
                this.ytPlayer.loadVideoById(item.source);
                break;
            case 'html':
                this.htmlContainer.style.display = 'block';
                fetch(item.source)
                    .then(response => {
                        if (!response.ok) { // Check for errors like 404 Not Found
                            throw new Error(`HTTP error! Status: ${response.status}`);
                        }
                        return response.text(); // Get the file content as a string
                    })
                    .then(htmlContent => {
                        // Success! Inject the fetched HTML into our container.
                        this.htmlContainer.innerHTML = htmlContent;
                        // Now start the timer for how long to display it.
                        setTimeout(this.playNext, item.duration);
                    })
                    .catch(error => {
                        // If fetching fails, log the error and skip to the next item.
                        console.error(`Could not fetch HTML content from ${item.source}:`, error);
                        this.htmlContainer.innerHTML = `<div style="color:red; text-align:center; padding-top: 40vh;">Failed to load content:<br>${item.source}</div>`;
                        // Don't get stuck! Immediately try to play the next item after a short delay.
                        setTimeout(this.playNext, 3000);
                    });
                break;
        }
    }
    onVideoEnded() { this.playNext(); }
    onPlayerStateChange(event) { if (event.data === YT.PlayerState.ENDED) { this.playNext(); } }
    setupYouTubePlayer() {
        this.ytPlayer = new YT.Player('youtube-player', {
            height: '100%', width: '100%',
            playerVars: { 'autoplay': 1, 'controls': 0, 'showinfo': 0, 'rel': 0, 'modestbranding': 1 },
            events: { 'onReady': (e) => e.target.setVolume(50), 'onStateChange': this.onPlayerStateChange }
        });
    }
}