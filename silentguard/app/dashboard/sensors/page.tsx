"use client";

import {
  Cpu,
  Plus,
  Search,
  Wifi,
  MapPin,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";

import { useEffect, useState } from "react";

import {
  getSensors,
  createSensor,
  updateSensor,
  deleteSensor,
  type Sensor,
} from "../../lib/api";


// ==========================================
// SENSOR TYPE
// ==========================================

import { useCanOperate } from "../../lib/auth";


// ==========================================
// PAGE
// ==========================================

export default function SensorsPage() {
  const canOperate = useCanOperate();

  const [sensors, setSensors] = useState<Sensor[]>([]);

  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");


  // ==========================================
  // MODAL
  // ==========================================

  const [showModal, setShowModal] = useState(false);

  const [editingSensor, setEditingSensor] =
    useState<Sensor | null>(null);


  // ==========================================
  // FORM
  // ==========================================

  const [name, setName] = useState("");

  const [location, setLocation] = useState("");

  const [latitude, setLatitude] = useState("");

  const [longitude, setLongitude] = useState("");

  const [threshold, setThreshold] = useState("85");

  const [saving, setSaving] = useState(false);


  // ==========================================
  // GET SENSORS
  // ==========================================

  async function loadSensors() {

    try {

      setLoading(true);

      setError("");

      const data = await getSensors();

      setSensors(data);

    } catch (err) {

      console.error(err);

      setError("Failed to load sensors");

    } finally {

      setLoading(false);

    }
  }


  // Load sensors when page opens

  useEffect(() => {
    getSensors().then(setSensors)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);


  // ==========================================
  // OPEN ADD MODAL
  // ==========================================

  function openAddModal() {

    setEditingSensor(null);

    setName("");

    setLocation("");

    setLatitude("");

    setLongitude("");

    setThreshold("85");

    setShowModal(true);

  }


  // ==========================================
  // OPEN EDIT MODAL
  // ==========================================

  function openEditModal(sensor: Sensor) {

    setEditingSensor(sensor);

    setName(sensor.name);

    setLocation(sensor.location);

    setLatitude(String(sensor.latitude));

    setLongitude(String(sensor.longitude));

    setThreshold(String(sensor.noise_threshold));

    setShowModal(true);

  }


  // ==========================================
  // CLOSE MODAL
  // ==========================================

  function closeModal() {

    if (saving) return;

    setShowModal(false);

  }


  // ==========================================
  // SAVE SENSOR
  // ==========================================

  async function handleSubmit(
    e: React.FormEvent
  ) {

    e.preventDefault();

    try {

      setSaving(true);

      setError("");


      // ==============================
      // EDIT
      // ==============================

      if (editingSensor) {

        await updateSensor(
          editingSensor.id,
          {
            name: name,
            location: location,
            latitude: Number(latitude),
            longitude: Number(longitude),
            noise_threshold: Number(threshold),
          }
        );

      }

      // ==============================
      // CREATE
      // ==============================

      else {

        await createSensor({
          name: name,
          location: location,
          latitude: Number(latitude),
          longitude: Number(longitude),
          noise_threshold: Number(threshold),
        });

      }


      // Refresh data from database

      await loadSensors();

      setShowModal(false);

    } catch (err) {

      setError((err as Error).message);

    } finally {

      setSaving(false);

    }

  }


  // ==========================================
  // DELETE SENSOR
  // ==========================================

  async function handleDelete(
    sensor: Sensor
  ) {

    const confirmed = window.confirm(
      `Are you sure you want to delete ${sensor.name}?`
    );

    if (!confirmed) return;


    try {

      setError("");

      await deleteSensor(sensor.id);

      // Remove immediately from UI

      setSensors((current) =>
        current.filter(
          (item) => item.id !== sensor.id
        )
      );

    } catch (err) {

      setError((err as Error).message);

    }

  }


  // ==========================================
  // SEARCH
  // ==========================================

  const filteredSensors = sensors.filter(
    (sensor) => {

      const value =
        search.toLowerCase();

      return (
        sensor.name
          .toLowerCase()
          .includes(value) ||

        sensor.location
          .toLowerCase()
          .includes(value) ||

        sensor.status
          .toLowerCase()
          .includes(value)
      );

    }
  );


  // ==========================================
  // UI
  // ==========================================

  return (

    <div className="space-y-6">

      {/* ================================= */}
      {/* HEADER */}
      {/* ================================= */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h1 className="text-3xl font-bold text-slate-900">
            Sensors
          </h1>

          <p className="mt-2 text-slate-600">
            Manage all Raspberry Pi monitoring devices.
          </p>

        </div>


        {canOperate && <button
          onClick={openAddModal}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
        >

          <Plus size={18} />

          Add Sensor

        </button>}

      </div>


      {/* ================================= */}
      {/* ERROR */}
      {/* ================================= */}

      {error && !showModal && (

  <div className="rounded-xl bg-red-50 px-4 py-3 text-red-600">

    {String(error)}

  </div>

)}


      {/* ================================= */}
      {/* SEARCH */}
      {/* ================================= */}

      <div className="flex max-w-md items-center rounded-xl border border-slate-300 bg-white px-4 py-3">

        <Search
          className="text-slate-400"
          size={18}
        />

        <input
          type="text"
          placeholder="Search sensor..."
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
          className="ml-3 w-full bg-transparent outline-none"
        />

      </div>


      {/* ================================= */}
      {/* TABLE */}
      {/* ================================= */}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-md">

        <table className="w-full">

          <thead className="bg-slate-100">

            <tr className="text-left text-sm text-slate-600">

              <th className="px-6 py-4">
                Sensor
              </th>

              <th className="px-6 py-4">
                Location
              </th>

              <th className="px-6 py-4">
                Coordinates
              </th>

              <th className="px-6 py-4">
                Alert threshold
              </th>

              <th className="px-6 py-4">
                Status
              </th>

              <th className="px-6 py-4">
                Actions
              </th>

            </tr>

          </thead>


          <tbody>

            {/* LOADING */}

            {loading && (

              <tr>

                <td
                  colSpan={6}
                  className="px-6 py-10 text-center text-slate-500"
                >

                  Loading sensors...

                </td>

              </tr>

            )}


            {/* NO SENSORS */}

            {!loading &&
              filteredSensors.length === 0 && (

                <tr>

                  <td
                    colSpan={6}
                    className="px-6 py-10 text-center text-slate-500"
                  >

                    No sensors found.

                  </td>

                </tr>

              )}


            {/* SENSOR ROWS */}

            {!loading &&
              filteredSensors.map((sensor) => (

                <tr
                  key={sensor.id}
                  className="border-t hover:bg-slate-50"
                >

                  {/* SENSOR */}

                  <td className="px-6 py-5">

                    <div className="flex items-center gap-3">

                      <Cpu className="text-blue-600" />

                      <div>

                        <span className="font-semibold">

                          {sensor.name}

                        </span>

                        <p className="text-xs text-slate-400">

                          RPI-
                          {String(sensor.id).padStart(
                            3,
                            "0"
                          )}

                        </p>

                      </div>

                    </div>

                  </td>


                  {/* LOCATION */}

                  <td className="px-6 py-5">

                    <div className="flex items-center gap-2">

                      <MapPin size={16} />

                      {sensor.location}

                    </div>

                  </td>


                  <td className="whitespace-nowrap px-6 py-5">{sensor.latitude}, {sensor.longitude}</td>
                  <td className="whitespace-nowrap px-6 py-5">{sensor.noise_threshold} dB</td>

                  {/* STATUS */}

                  <td className="px-6 py-5">

                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
                        sensor.status === "Online"
                          ? "bg-green-100 text-green-600"
                          : sensor.status === "Warning"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-red-100 text-red-600"
                      }`}
                    >

                      <Wifi size={14} />

                      {sensor.status}

                    </span>

                  </td>


                  {/* ACTIONS */}

                  <td className="px-6 py-5">

                    {canOperate && <div className="flex gap-3">

                      {/* EDIT */}

                      <button
                        onClick={() =>
                          openEditModal(sensor)
                        }
                        aria-label={`Edit ${sensor.name}`}
                        className="rounded-lg bg-blue-100 p-2 text-blue-600 hover:bg-blue-200"
                      >

                        <SquarePen size={18} />

                      </button>


                      {/* DELETE */}

                      <button
                        onClick={() =>
                          handleDelete(sensor)
                        }
                        aria-label={`Delete ${sensor.name}`}
                        className="rounded-lg bg-red-100 p-2 text-red-600 hover:bg-red-200"
                      >

                        <Trash2 size={18} />

                      </button>

                    </div>}

                  </td>

                </tr>

              ))}

          </tbody>

        </table>

      </div>


      {/* ================================= */}
      {/* ADD / EDIT MODAL */}
      {/* ================================= */}

      {showModal && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">

          <div role="dialog" aria-modal="true" aria-labelledby="sensor-form-title" className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">

            {/* MODAL HEADER */}

            <div className="mb-6 flex items-center justify-between">

              <div>

                <h2 id="sensor-form-title" className="text-xl font-bold text-slate-900">

                  {editingSensor
                    ? "Edit Sensor"
                    : "Add Sensor"}

                </h2>

                <p className="mt-1 text-sm text-slate-500">

                  {editingSensor
                    ? "Update sensor information."
                    : "Add a new Raspberry Pi sensor."}

                </p>

              </div>


              <button
                aria-label="Close sensor form"
                onClick={closeModal}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >

                <X size={20} />

              </button>

            </div>


            {/* FORM */}

            <form
              onSubmit={handleSubmit}
              className="space-y-4"
            >

              {/* NAME */}

              <div>

                <label className="mb-1 block text-sm font-medium text-slate-700">

                  Sensor Name

                </label>

                <input
                  required
                  aria-label="Sensor Name" maxLength={100}
                  value={name}
                  onChange={(e) =>
                    setName(e.target.value)
                  }
                  placeholder="Main Gate Sensor"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />

              </div>


              {/* LOCATION */}

              <div>

                <label className="mb-1 block text-sm font-medium text-slate-700">

                  Location

                </label>

                <input
                  required
                  aria-label="Location" maxLength={200}
                  value={location}
                  onChange={(e) =>
                    setLocation(e.target.value)
                  }
                  placeholder="IIT BHU Main Gate"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />

              </div>


              {/* LATITUDE / LONGITUDE */}

              <div className="grid grid-cols-2 gap-4">

                <div>

                  <label className="mb-1 block text-sm font-medium text-slate-700">

                    Latitude

                  </label>

                  <input
                    required
                    type="number"
                    step="any"
                    aria-label="Latitude" min={-90} max={90}
                    value={latitude}
                    onChange={(e) =>
                      setLatitude(e.target.value)
                    }
                    placeholder="25.267"
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                  />

                </div>


                <div>

                  <label className="mb-1 block text-sm font-medium text-slate-700">

                    Longitude

                  </label>

                  <input
                    required
                    type="number"
                    step="any"
                    aria-label="Longitude" min={-180} max={180}
                    value={longitude}
                    onChange={(e) =>
                      setLongitude(e.target.value)
                    }
                    placeholder="82.991"
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                  />

                </div>

              </div>


              <label className="grid gap-1">Alert threshold (dB)
                <input required type="number" min={0} max={200} step="any"
                  value={threshold} onChange={(event) => setThreshold(event.target.value)}
                  className="rounded-xl border border-slate-300 p-3" />
              </label>
              {error && <p role="alert" className="text-red-700">{error}</p>}

              {/* BUTTONS */}

              <div className="flex justify-end gap-3 pt-4">

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                >

                  Cancel

                </button>


                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >

                  {saving
                    ? "Saving..."
                    : editingSensor
                    ? "Update Sensor"
                    : "Add Sensor"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>

  );
}
