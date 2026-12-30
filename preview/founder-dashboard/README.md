# RENAISSANCE Founder Dashboard Preview

A standalone, responsive, static preview of the LYCEUM | IX / RENAISSANCE Founder workspace.

## Try the interface

Open `index.html` in a browser, or visit the repository's GitHub Pages URL after the preview workflow completes successfully. The workflow publishes this folder as the site root.

- **Themes:** Imperial Command, Cosmic Intelligence, and Neo-Classical.
- **Appearance:** Dark and Light modes can be combined with any theme.
- **Languages:** Indonesian, Sundanese (Loma, Lemes, and Lemes Pisan), English, Spanish, French, German, Portuguese, Arabic, Japanese, Korean, and Simplified Chinese.
- **Spaces:** Command Center, Cordova, Faber Studio, Ludens Manuskrip, and Lebak Cawene.
- **Preferences:** Theme, mode, and language are saved in the current browser.

## Preview boundary

This is a front-end interaction preview. It does not connect to authentication, databases, storage, AINUN Core, or cross-device synchronization. Preferences are stored locally in the browser and do not sync between devices.

No application dependencies or build tools are required. The page is plain HTML, CSS, and JavaScript.


## BUILD-34 — Functional workspace navigation

The five core spaces now open distinct workspace views from the sidebar, dashboard cards, and quick actions. Each view has its own title and purpose summary, and a return action to Command Center. The Control Center remains a separate internal system view. This checkpoint is still a static front-end shell: module data, authentication, backend services, and cross-device sync are not connected.
