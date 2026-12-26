export function create_video_playback(create_player, schedule_frame) {
  const listeners = new Set();
  let current = null;
  let owner = null;

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function player_for(post_id, index, uri) {
    if (current && current.post_id === post_id && current.index === index && current.uri === uri) {
      return current.player;
    }
    return null;
  }

  function stop(post_id) {
    if (!current || current.post_id !== post_id) {
      return;
    }

    const { player } = current;
    current = null;
    owner = null;
    player.pause();
    listeners.forEach(listener => listener());
    player.release();
  }

  function start(post_id, index, uri) {
    if (player_for(post_id, index, uri)) {
      return;
    }

    if (current) {
      stop(current.post_id);
    }
    const player = create_player(uri);
    player.loop = true;
    current = { post_id, index, uri, player };
    listeners.forEach(listener => listener());
    schedule_frame(() => {
      if (current?.player === player && !owner) {
        stop(post_id);
      }
    });
  }

  function show(player) {
    if (current?.player !== player) {
      return;
    }

    const view = {};
    owner = view;
    player.play();

    return () => {
      // Let the next screen take over the player before stopping an offscreen video.
      schedule_frame(() => {
        if (owner === view) {
          stop(current.post_id);
        }
      });
    };
  }

  return { subscribe, player_for, start, show, stop };
}
