declare global {
    namespace App {
        interface Error {
            database?: boolean;
        }
    }
}

// Svelte only types autocorrect on inputs, but it's a global attribute that Chrome on Android passes to the keyboard
declare module 'svelte/elements' {
    interface HTMLTextareaAttributes {
        autocorrect?: 'on' | 'off' | '' | undefined | null;
    }
}

export {};
