import { app } from './app';
import { startSchedulers } from './jobs/periodos.job';

const port = Number(process.env.PORT ?? 3000);

startSchedulers();

app.listen(port, () => {
  console.log(`API escuchando en http://localhost:${port}`);
});
