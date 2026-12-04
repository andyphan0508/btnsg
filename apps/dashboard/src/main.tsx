import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './dashboard.css';
// CSS đố vui gộp vào file CSS chính: tách riêng (quiz-*.css) thì trình chặn quảng cáo có thể chặn → trắng trang.
import './screens/Quiz/quiz.css';
import { installLoadingIndicator } from './lib/loading';

installLoadingIndicator();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
