import { HelpGuideVideo } from '../static-pages/help/help.models';

/**
 * The welcome video shown to visitors on the homepage, introducing what STO
 * Info does.
 *
 * It plays in the help guides' player, which loads nothing from YouTube until
 * the visitor presses play. With `videoId` emptied the homepage shows no
 * video at all, so the panel can be taken down without touching the page.
 */
export const WELCOME_VIDEO: HelpGuideVideo = {
  videoId: 'FZmk2ThNw8M',
  title:
    'Welcome to STO Info, the Star Trek Online Info Portal | Star Trek Online Info',
};
