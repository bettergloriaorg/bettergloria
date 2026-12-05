// "What do you need to get done?": six shortcuts to the most-asked tasks.
// A tile becomes a link only when its page exists (ready: true), so the page
// never links to something that is not built yet.

import { LocalLink as Link } from "../ui/LocalLink.jsx";
import { T } from "../../lib/I18n.jsx";
import Icon from "../ui/Icon.jsx";

const tasks = [
  { key: "clearance", icon: "file-check", to: "/services/barangay-clearance", ready: false },
  { key: "permit", icon: "store", to: "/services/business-permit", ready: false },
  { key: "records", icon: "scroll-text", to: "/services/civil-records", ready: false },
  { key: "garbage", icon: "trash-2", to: "/services/garbage-schedule", ready: false },
  { key: "ids", icon: "id-card", to: "/services/ids-and-assistance", ready: false },
  { key: "hotlines", icon: "siren", to: "/hotlines", ready: false },
];

function Tile({ task }) {
  const inner = (
    <>
      <span className="task__icon" aria-hidden="true">
        <Icon name={task.icon} size={24} />
      </span>
      <span className="task__text">
        <span className="task__label">
          <T id={`home.tasks.${task.key}.label`} />
        </span>
        <span className="task__line">
          <T id={`home.tasks.${task.key}.line`} />
        </span>
      </span>
      {task.ready ? (
        <span className="task__arrow" aria-hidden="true">
          <Icon name="arrow-up-right" size={20} />
        </span>
      ) : (
        <span className="pill">
          <T id="shared.status.comingSoon" />
        </span>
      )}
    </>
  );
  return task.ready ? (
    <Link to={task.to} className="task">
      {inner}
    </Link>
  ) : (
    <div className="task">{inner}</div>
  );
}

export default function CommonTasks() {
  return (
    <section className="section" aria-labelledby="tasks-heading">
      <div className="container">
        <h2 id="tasks-heading" className="section-title">
          <T id="home.tasks.heading" />
        </h2>
        <ul className="tasks">
          {tasks.map((task) => (
            <li key={task.key}>
              <Tile task={task} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
