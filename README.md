# Leaflight

A mobile-first portfolio prototype for a picture book marketplace. It explores how an author and an illustrator can move from a book brief to a shortlist in one browser. All characters, projects, writing and inline SVG illustrations were created for this demo.

## Run locally

Open `index.html` in a modern browser. For consistent storage across reloads, run the following command from the folder containing the file and open the local address printed by Python.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

The single HTML file includes the CSS, JavaScript and artwork. No build, package install, account or API key is required.

## Try the workflow

1. As Mina, edit the fictional draft or keep the sample details. Select **Post brief**.
2. Select **View as illustrator**. As Theo, choose a portfolio piece, edit the note and select **Send application**.
3. Select **Review as author**, inspect the sample and choose **Shortlist Theo**.
4. Reload to check the saved shortlist. Choose **Reset demo** to restore the draft.

## Simulation boundaries

The role switcher simulates both sides of a single project. This is an independent demonstration with no client affiliation. There is no authentication, backend, public posting, messaging, payment processing or cross-device sync. Changes use browser local storage when available and otherwise last until refresh. Use fictional details only.
