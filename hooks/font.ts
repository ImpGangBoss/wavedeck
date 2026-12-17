import { SIGN_SETS } from './look'

const { agents, branch, hours, ram, cpu, project, alert } = SIGN_SETS.nerd
const SAMPLE = [agents, branch, hours, ram, cpu, project, alert].join('  ')

/** A mod can neither install a font nor see which one the terminal uses, so it shows a sample and says what to do. */
export const FONT_HELP = `Seven small pictures should stand here:  ${SAMPLE}

You see them: your font has the icons. Set "icons" to "nerd" for Wavedeck in /config, then run /reload-plugins.

You see boxes or question marks: install a free Nerd Font first.
1. Windows: winget install DEVCOM.JetBrainsMonoNerdFont
   macOS:   brew install --cask font-jetbrains-mono-nerd-font
   Linux:   unpack one from https://www.nerdfonts.com/font-downloads into ~/.local/share/fonts, then run fc-cache -f
2. Choose "JetBrainsMono Nerd Font" in your terminal's settings and open a new window.
3. Run /wavedeck font again to see whether the pictures are there.

Without it nothing is missing: the plain signs work in every font.`
