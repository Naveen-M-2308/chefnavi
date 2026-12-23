import { useEffect, useState } from 'react';
import {
  MdAltRoute, MdClose, MdExpandLess, MdFlag, MdForkLeft, MdForkRight, MdList,
  MdNavigation, MdRoundaboutLeft, MdRoundaboutRight, MdStraight, MdTurnLeft, MdTurnRight, MdTurnSharpLeft,
  MdTurnSharpRight, MdTurnSlightLeft, MdTurnSlightRight, MdUTurnLeft, MdUTurnRight,
  MdVolumeOff, MdVolumeUp,
} from 'react-icons/md';
import { distanceLabel, durationLabel } from '../navigation/routeProgress';

const arrows = {
  TURN_LEFT: MdTurnLeft, TURN_RIGHT: MdTurnRight, TURN_SLIGHT_LEFT: MdTurnSlightLeft,
  TURN_SLIGHT_RIGHT: MdTurnSlightRight, TURN_SHARP_LEFT: MdTurnSharpLeft,
  TURN_SHARP_RIGHT: MdTurnSharpRight, UTURN_LEFT: MdUTurnLeft, UTURN_RIGHT: MdUTurnRight,
  ROUNDABOUT_LEFT: MdRoundaboutLeft, ROUNDABOUT_RIGHT: MdRoundaboutRight, FORK_LEFT: MdForkLeft,
  FORK_RIGHT: MdForkRight, ARRIVE: MdFlag, DEPART: MdNavigation,
};

export function Turn({ step }) {
  const Arrow = arrows[step?.maneuver] || MdStraight;
  return <Arrow aria-hidden="true" />;
}

export function RideGuidance({ directions, point, camera, setCamera, showSteps, gpsError }) {
  const { progress, loading, error } = directions;
  const [voice, setVoice] = useState(false);
  const lost = !progress || gpsError || progress.gap > Math.max(55, point?.accuracy || 0);
  const turn = progress?.turn;
  const near = progress?.untilTurn < 50;
  const instruction = lost ? '' : progress.arrived ? 'Destination nearby' :
    (near ? 'In ' + distanceLabel(progress.untilTurn) + ', ' : '') + turn.text;

  useEffect(() => {
    if (!voice || !instruction) return;
    const speech = new SpeechSynthesisUtterance(instruction);
    speech.lang = 'en-IN';
    window.speechSynthesis.speak(speech);
    return () => window.speechSynthesis.cancel();
  }, [voice, voice && (near ? 'near' : 'far'), turn?.text, progress?.arrived, lost]);

  return (
    <>
      <div className="cn-guidance">
        <button className="cn-next" onClick={showSteps} aria-label="Show all directions">
          {lost ? <MdAltRoute /> : <Turn step={turn} />}
          <span>
            <strong>{lost ? (gpsError ? 'GPS paused' : loading ? 'Rerouting…' : 'Off route') :
              progress.arrived ? 'Nearby' : distanceLabel(progress.untilTurn)}</strong>
            <span>{lost ? error || 'Waiting for a new route' : turn.text}</span>
          </span>
          <MdList />
        </button>
        {!lost && progress.then && !progress.arrived && (
          <div className="cn-then">Then <Turn step={progress.then} /></div>
        )}
      </div>
      <div className="cn-drive-controls">
        {'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window && (
          <button className="cn-round" aria-label={voice ? 'Mute directions' : 'Speak directions'}
            aria-pressed={voice} onClick={() => setVoice(!voice)}>
            {voice ? <MdVolumeUp /> : <MdVolumeOff />}
          </button>
        )}
        <button className="cn-round" aria-label="Overview of route" onClick={() => setCamera('overview')}>
          <MdAltRoute />
        </button>
      </div>
      {camera === 'follow' ? (
        <div className="cn-speed">
          <strong>{Number.isFinite(point?.speed) && point.speed >= 0 ? Math.round(point.speed * 3.6) : '–'}</strong>km/h
        </div>
      ) : (
        <button className="cn-recenter" onClick={() => setCamera('follow')}><MdNavigation /> Re-center</button>
      )}
    </>
  );
}

export function TripBar({ progress, exit, showSteps, handoff, handoffText }) {
  const eta = Number.isFinite(progress?.duration)
    ? new Date(Date.now() + progress.duration).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
    : '';
  return (
    <div className="cn-trip-bar">
      <button className="cn-round" onClick={exit} aria-label="Exit guidance"><MdClose /></button>
      <button className="cn-trip-time" onClick={showSteps} aria-label="Route details">
        <MdExpandLess />
        <strong>{progress?.arrived ? 'Nearby' : progress?.roadEnd ? 'To pin' : durationLabel(progress?.duration)}</strong>
        {progress && <progress value={progress.fraction} max="1" aria-label="Route progress" />}
        <span>{distanceLabel(progress?.distance)}{eta && ' · ' + eta}</span>
      </button>
      <button className="cn-pill cn-primary" onClick={handoff}>{handoffText}</button>
    </div>
  );
}
