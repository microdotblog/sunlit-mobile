import { describe, expect, it, mock } from 'bun:test';

import { create_video_playback } from './videoPlayback';

function setup() {
  const frames = [];
  const create_player = mock(() => ({ play: mock(), pause: mock(), release: mock() }));
  const playback = create_video_playback(create_player, callback => frames.push(callback));
  const next_frame = () => frames.splice(0).forEach(callback => callback());
  playback.start('post', 1, 'clip.mp4');
  const player = playback.player_for('post', 1, 'clip.mp4');
  const hide = playback.show(player);
  return { playback, player, hide, next_frame, create_player };
}

describe('video playback', () => {
  it('keeps the player running through a screen change in either direction', () => {
    const { playback, player, hide, next_frame, create_player } = setup();

    hide();
    const close = playback.show(playback.player_for('post', 1, 'clip.mp4'));
    next_frame();
    playback.show(player);
    close();
    next_frame();

    expect(create_player).toHaveBeenCalledTimes(1);
    expect(player.loop).toBe(true);
    expect(player.pause).not.toHaveBeenCalled();
    expect(player.release).not.toHaveBeenCalled();
  });

  it('stops when the page leaves view and no screen takes over', () => {
    const { playback, player, hide, next_frame } = setup();
    expect(playback.player_for('post', 0, 'clip.mp4')).toBeNull();
    expect(playback.player_for('other', 1, 'clip.mp4')).toBeNull();
    expect(playback.player_for('post', 1, 'other.mp4')).toBeNull();

    hide();
    next_frame();

    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(player.release).toHaveBeenCalledTimes(1);
    expect(playback.player_for('post', 1, 'clip.mp4')).toBeNull();
  });

  it('never lets the old page stop a different video', () => {
    const { playback, player, hide, next_frame } = setup();
    hide();
    playback.start('post', 2, 'next.mp4');
    const next = playback.player_for('post', 2, 'next.mp4');
    playback.show(next);
    next_frame();

    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(player.release).toHaveBeenCalledTimes(1);
    expect(next.pause).not.toHaveBeenCalled();
  });

  it('releases a player if the page disappears before it can mount', () => {
    const { playback, next_frame } = setup();
    playback.start('post', 2, 'next.mp4');
    const next = playback.player_for('post', 2, 'next.mp4');
    next_frame();

    expect(next.play).not.toHaveBeenCalled();
    expect(next.release).toHaveBeenCalledTimes(1);
  });

  it('only stops the playing post when it scrolls offscreen', () => {
    const { playback, player } = setup();
    const changed = mock();
    const unsubscribe = playback.subscribe(changed);
    playback.stop('other');
    expect(changed).not.toHaveBeenCalled();
    playback.stop('post');
    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
