import './App.css'
import logo from './assets/logo.svg'

function App() {

  return (
    <>
      <main className="w-full bg-white h-screen">
        <nav className="w-full h-16 text-foreground flex items-center justify-between max-w-7xl mx-auto">
          <img src={logo} alt="Logo" className="h-12" />
          <div className="flex items-center space-x-4">
            <button className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md">Login</button>
            <button className="px-4 py-2 bg-primary text-primary-foreground rounded-md">Sign Up</button>
          </div>
        </nav>

        <section className="w-full h-screen bg-background flex items-center justify-center">
          <h1 className="text-3xl text-center font-bold underline">
            Hello world!
          </h1>
        </section>
      </main>
    </>
  )
}

export default App
