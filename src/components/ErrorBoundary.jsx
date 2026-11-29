import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("[ARVA] Ошибка интерфейса", error, info && info.componentStack);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="section" style={{ padding: "4rem 1.5rem", textAlign: "center" }}>
          <p className="eyebrow">ARVA</p>
          <h1 className="section__title">Что-то пошло не так</h1>
          <p className="section__lead">Обновите страницу — обычно этого достаточно.</p>
          <p style={{ marginTop: "1.5rem" }}>
            <button className="btn btn--primary" type="button" onClick={() => window.location.reload()}>
              Обновить
            </button>
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
