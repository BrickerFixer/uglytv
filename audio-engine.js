/*
* =========================================
* Web Audio API Sound Engine
* =========================================
* Handles loading and playing UI sounds with low latency.
*/
export class AudioEngine {
    constructor() {
        // Create a single, shared AudioContext.
        // The '||' is for compatibility with older Safari versions.
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.soundBuffers = new Map(); // Stores the pre-loaded audio data.
    }

    // --- Public Method: Resume Audio Context ---
    // Browsers often require a user interaction to start the audio context.
    // We will call this after the user clicks the "power on" button.
    unlock() {
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
            console.log("AudioContext resumed.");
        }
    }

    // --- Public Method: Load a sound into memory ---
    async loadSound(name, url) {
        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            // Decode the audio data from the file into a raw format the browser can use instantly.
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            this.soundBuffers.set(name, audioBuffer);
            console.log(`Sound loaded: ${name}`);
        } catch (error) {
            console.error(`Failed to load sound "${name}" from ${url}:`, error);
        }
    }

    // --- Public Method: Play a pre-loaded sound ---
    playSound(name) {
        // Don't try to play if the context is suspended or the sound isn't loaded.
        if (this.audioContext.state === 'suspended' || !this.soundBuffers.has(name)) {
            return;
        }

        // Create a new source node. This is a very cheap "player" instance.
        const source = this.audioContext.createBufferSource();
        source.buffer = this.soundBuffers.get(name);
        
        // Connect the player to the speakers and start it immediately.
        source.connect(this.audioContext.destination);
        source.start(0); // 0 means play now.
    }
}