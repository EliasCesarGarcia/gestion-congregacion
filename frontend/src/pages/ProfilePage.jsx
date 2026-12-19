/**
 * ARCHIVO: ProfilePage.jsx
 * UBICACIÓN: /frontend/src/pages/ProfilePage.jsx
 *
 * DESCRIPCIÓN TÉCNICA (SENIOR):
 * Este componente es el núcleo de gestión de identidad del usuario.
 * Implementa:
 * 1. Internacionalización (i18n) con soporte completo para idiomas RTL (Árabe/Hebreo).
 * 2. SEO 2026: Metadatos dinámicos mediante React Helmet y optimización de LCP con WebP.
 * 3. SEGURIDAD: Validación de integridad de archivos en el cliente y cambio de contraseña con la contraseña actual.
 *
 * CAMBIOS (2026-12-19):
 *  - El teléfono se edita con país y número (CampoTelefono) y se guarda como
 *    "+54 11 2345-6789", igual que en la ficha de la persona. Un teléfono viejo
 *    de solo números se abre con Argentina por defecto. Se valida con
 *    lib/validaciones.js; el backend vuelve a comprobarlo y es quien decide.
 *
 * CAMBIOS (seguridad, 15/12):
 *  - Se quitó el paso del PIN por correo (/api/request-pin y /api/verify-pin
 *    están cerradas con 503, así que ningún dato se podía editar). El backend
 *    nunca exigió ese PIN: la seguridad real es la sesión y, para cambiar la
 *    contraseña, la contraseña actual.
 *  - Mínimo de clave: 12 caracteres para cuentas con cargo y superadmins
 *    (permisos.es_superadmin || permisos.es_encargado_general), 8 para el
 *    resto. El backend vuelve a comprobarlo y es quien decide.
 *  - La guía de escritura de la clave y la del USUARIO (3 a 40 caracteres, sin
 *    espacios) se calculan al escribir, con ícono y texto legibles en todos
 *    los temas. Antes el formulario de usuario mostraba reglas de contraseña.
 *  - Los errores del servidor se muestran con su texto (400 clave débil, 429
 *    demasiados intentos, 409 usuario en uso, etc.).
 *  - Se dejó de pedir /api/check-username (esa ruta ya no existe) y de enviar
 *    persona_id y usuario_id (el backend toma la persona de la sesión).
 *
 * CAMBIOS (seguridad, 16/12):
 *  - Cambiar usuario, correo o teléfono pide la contraseña actual.
 *  - La guía del usuario usa las mismas reglas que el backend.
 *  - "Guardar cambio" y "Cancelar" usan Boton y GrupoBotones.
 *
 * CAMBIOS (seguridad, 18/12, administrador de contraseñas del navegador):
 *  - Chrome tomaba el campo de usuario o teléfono como "usuario" y el campo
 *    "Contraseña actual" como "contraseña", ofrecía guardarlos y después
 *    rellenaba la clave solo (también en un equipo compartido). Ahora el campo
 *    "Contraseña actual" lleva autoComplete="new-password" (el navegador no lo
 *    rellena) y las marcas data-lpignore, data-1p-ignore y data-bwignore
 *    (LastPass, 1Password y Bitwarden lo ignoran). Los campos de usuario,
 *    correo y teléfono llevan autoComplete="off".
 *  - Ningún sitio puede impedir del todo que un navegador OFREZCA guardar una
 *    clave: eso lo decide cada persona en su navegador.
 *
 * 4. UX ADAPTATIVA: Uso de Propiedades Lógicas de CSS (Logical Properties) para auto-espejado de interfaz.
 */

import React, { useContext, useState, useRef, useEffect, useMemo } from "react";
import { AppContext } from "../context/AppContext";
import { useTranslation } from "react-i18next"; // i18n
import { Helmet } from "react-helmet-async"; // Motor de SEO para controlar títulos y etiquetas

// Colección de Iconos institucionales
import {
  User,
  Shield,
  Mail,
  Key,
  Camera,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
  UserCircle,
  HelpCircle,
  FileText,
  LogOut,
  ArrowRight,
  Circle,
  Phone,
  Hash,
  ShieldAlert,
  MapPin,
  Building2,
  Map,
  Landmark,
  Globe2,
  Globe,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  UserRoundPlus,
} from "lucide-react";

// Motor de animaciones (Alias 'Motion' para cumplir reglas de calidad de código)
import { motion as Motion, AnimatePresence } from "framer-motion";
import imageCompression from "browser-image-compression"; // Compresor de imágenes inteligente
import axios from "axios"; // Cliente para comunicación con el servidor
import { supabase } from "../lib/supabase"; // Conexión con el almacenamiento de la nube
import { useNavigate } from "react-router-dom"; // Navegador interno de la aplicación
import Modal from "../components/Modal"; // Ventanas emergentes de aviso
import Boton from "../components/ui/Boton";
import TituloSeccion from "../components/ui/TituloSeccion";
import Aviso from "../components/ui/Aviso";
import GrupoBotones from "../components/ui/GrupoBotones";
import { CampoClave, CampoTelefono } from "../components/ui/Campo";
import {
  armarContacto,
  dividirContacto,
  listarPaises,
  validarTelefono,
} from "../lib/validaciones";

// ==========================================================
// --- COMPONENTES AUXILIARES (PIEZAS PEQUEÑAS DE LA WEB) ---
// ==========================================================

/**
 * ReqItem: un requisito de la guía de escritura. Lleva ícono y texto (no solo
 * color) y un aviso para lectores de pantalla; usa colores del tema para leerse
 * en cualquier tema y horario.
 */
function ReqItem({ met, text }) {
  const { t } = useTranslation();
  const Icono = met ? CheckCircle2 : Circle;
  return (
    <div
      className={`flex items-start gap-2 text-start text-xs sm:text-sm transition-colors ${met ? "font-semibold text-jw-text-main" : "text-jw-texto-suave"}`}
    >
      <Icono
        className={`mt-0.5 size-4 shrink-0 ${met ? "text-green-600" : "text-jw-texto-suave"}`}
        aria-hidden="true"
      />
      <span className="min-w-0 break-words">{text}</span>
      <span className="sr-only">
        {met
          ? t("profile_req_ok", "cumplido")
          : t("profile_req_pendiente", "pendiente")}
      </span>
    </div>
  );
}

// --- REGLAS DE CLAVE Y USUARIO (las mismas que aplica el backend) ---
const CLAVE_MINIMA_NORMAL = 8;
const CLAVE_MINIMA_CARGO = 12; // cuentas con cargo y superadmins
const CLAVE_MAX_BYTES = 72; // máximo que admite bcrypt
const USUARIO_MIN = 3;
const USUARIO_MAX = 40;

// Caja de la guía de escritura (una columna en celular, dos desde sm).
const GUIA_CLASE =
  "grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-control border border-jw-borde-suave bg-jw-fondo-campo shadow-tarjeta";

const largoEnBytes = (texto) => new TextEncoder().encode(texto).length;

// Qué requisitos cumple una clave (mayúscula, número y símbolo; símbolo es
// cualquier carácter que no sea letra a-z ni número, igual que el backend).
function evaluarClave(clave, minimo) {
  return {
    length: clave.length >= minimo,
    upper: /[A-Z]/.test(clave),
    number: /[0-9]/.test(clave),
    symbol: /[^a-zA-Z0-9]/.test(clave),
    maximo: largoEnBytes(clave) <= CLAVE_MAX_BYTES,
  };
}

const claveFuerte = (clave, minimo) => {
  const r = evaluarClave(clave, minimo);
  return r.length && r.upper && r.number && r.symbol && r.maximo;
};

// Qué requisitos cumple un usuario (iguales a los del backend): largo en
// caracteres, sin espacios ni caracteres invisibles, y sin < ni >.
function evaluarUsuario(valor) {
  const v = String(valor ?? "").trim();
  const largo = [...v].length;
  return {
    largo: largo >= USUARIO_MIN && largo <= USUARIO_MAX,
    sinEspacios: v.length > 0 && !/[\s\p{C}]/u.test(v),
    sinSignos: !/[<>]/.test(v),
  };
}

/**
 * PassInput: Un cuadro de texto especial para contraseñas que permite ver/ocultar los puntos.
 */
function PassInput({
  placeholder,
  show,
  setShow,
  value,
  onChange,
  isValidMatch,
}) {
  let borderColor = "border-jw-border";
  if (isValidMatch === true) borderColor = "border-green-500 bg-green-50";
  if (isValidMatch === false) borderColor = "border-red-500 bg-red-50";
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full p-3 rounded-xl border-2 ${borderColor} outline-none text-sm focus:ring-2 focus:ring-jw-blue text-jw-navy transition-all`}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute inset-inline-end-3 top-3 text-gray-400 hover:text-jw-blue transition-colors"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

/**
 * EditableRow: Una fila elegante que muestra un dato y tiene un botón de "Modificar".
 */
function EditableRow({ label, value, icon, onEdit }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-gray-200 pb-4 gap-3">
      <div className="flex items-center gap-4 text-start">
        <div className="p-2.5 bg-slate-300 rounded-xl text-gray-600 shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-gray-600 uppercase tracking-widest mb-0.5">
            {label}
          </p>
          <p className="text-sm sm:text-base text-jw-navy font-semibold truncate">
            {value}
          </p>
        </div>
      </div>
      <button
        onClick={onEdit}
        className="w-full sm:w-auto bg-slate-200 px-5 py-2.5 sm:px-4 sm:py-2 rounded-xl text-jw-blue font-bold text-[11px] hover:bg-jw-blue hover:text-white transition-all duration-300 hover:scale-105 active:scale-95 uppercase tracking-widest border border-jw-border sm:border-transparent hover:border-jw-blue italic shadow-sm sm:shadow-none"
      >
        {t("profile_btn_modify", "Modificar")}
      </button>
    </div>
  );
}

// ==========================================================
// --- COMPONENTE PRINCIPAL (LA PÁGINA ENTERA) ---
// ==========================================================

function ProfilePage() {
  // --- BLOQUE 1: CONFIGURACIÓN E IDIOMAS ---
  const { t, i18n, ready } = useTranslation(); // Herramienta para traducir textos

  const { user, login, logoutTodos, permisos } = useContext(AppContext); // 'user' ya es el objeto directo

  // Cuentas con cargo y superadmins: clave de 12 o más (el backend lo vuelve a exigir)
  const claveMinima =
    permisos?.es_superadmin || permisos?.es_encargado_general
      ? CLAVE_MINIMA_CARGO
      : CLAVE_MINIMA_NORMAL;

  const navigate = useNavigate(); // Herramienta para moverse entre páginas
  const fileInputRef = useRef(null); // Referencia oculta para el selector de archivos
  const scrollRef = useRef(null); // Referencia para mover la galería de fotos

  // Enlace base para las imágenes de perfil en la nube
  const urlBase =
    "https://zigdywbtvyvubgnziwtn.supabase.co/storage/v1/object/public/People_profile/";

  // --- BLOQUE 2: ESTADOS (LA MEMORIA DE LA PÁGINA) ---
  const [loading, setLoading] = useState(false); // Indica si el sistema está trabajando
  const [editingField, setEditingField] = useState(null); // Qué campo estamos cambiando ahora
  const [verificationStep, setVerificationStep] = useState(0); // 0 = sin editar, 4 = formulario abierto (ya no hay PIN)
  const [modal, setModal] = useState({
    show: false,
    type: "confirm",
    title: "",
    message: "",
    onConfirm: null,
  });
  const [seguridadDate, setSeguridadDate] = useState(""); // Fecha traducida de seguridad
  const [imgTimestamp, setImgTimestamp] = useState(Date.now()); // Para refrescar la foto al instante

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [formValues, setFormValues] = useState({
    newValue: "",
    currentPass: "",
    confirmPass: "",
    adminNote: "",
    descripcionLarga: "",
    contactoPais: "AR",
    contactoNumero: "",
  });
  const [errorTelefono, setErrorTelefono] = useState(""); // error del campo teléfono
  const [usernameExists, setUsernameExists] = useState(false); // el servidor dijo que ya está en uso (409)
  const [showAdminBroadcast, setShowAdminBroadcast] = useState(false);
  const [avatarGender, setAvatarGender] = useState(null);
  const [showGallery, setShowGallery] = useState(true);

  // Países con su código (+NN), en el idioma de la pantalla.
  const idiomaPantalla = (i18n.language || "es").split("-")[0];
  const paises = useMemo(() => listarPaises(idiomaPantalla), [idiomaPantalla]);

  // --- BLOQUE 3: FUNCIONES DE CARGA Y SEGURIDAD ---

  // Se ejecuta al abrir la página: busca la fecha de seguridad y la traduce
  useEffect(() => {
    axios
      .get("/api/seguridad-info")
      .then((res) => {
        const date = new Date(res.data.updated_at);
        setSeguridadDate(
          date.toLocaleDateString(i18n.language, {
            // Localización dinámica de fecha
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
        );
      })
      .catch(() => setSeguridadDate(t("profile_not_available", "No disponible")));

    if (window.location.hash === "#seguridad") {
      const element = document.getElementById("seguridad");
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: "instant", block: "start" });
        }, 0);
      }
    }
  }, [i18n.language, t]);

  if (!ready) return null; // Si el idioma no cargó, esperamos un milisegundo antes de renderizar

  // --- BLOQUE 4: ACCIONES (CAMBIAR DATOS, SUBIR FOTOS) ---

  // --- MANEJADORES DE ACCIONES ---
  const handleEditClick = (field) => {
    setEditingField(field);
    // Sin PIN por correo: se abre directo el formulario.
    setVerificationStep(4);
    setUsernameExists(false);
    setErrorTelefono("");
    let initialVal = "";
    let tel = { pais: "AR", numero: "" };
    if (field === "contacto") tel = dividirContacto(user.contacto, "AR");
    if (field === "email") initialVal = user.email || "";
    setFormValues({
      ...formValues,
      newValue: initialVal,
      contactoPais: tel.pais,
      contactoNumero: tel.numero,
      currentPass: "",
      confirmPass: "",
    });
  };

  // --- FUNCIÓN REFORZADA (SEGURIDAD ELITE): Subir una foto real ---
  const handleUpdateImage = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // VALIDACIÓN DE SEGURIDAD 2026:
    // Solo permitimos imágenes y prohibimos archivos de más de 5 Megas
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setModal({
        show: true,
        type: "error",
        title: t("error", "Error"),
        message: "Solo se admiten imágenes JPG, PNG o WebP.",
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setModal({
        show: true,
        type: "error",
        title: t("error", "Error"),
        message: "La imagen es demasiado grande (Máximo 5MB).",
      });
      return;
    }

    setLoading(true);
    try {
      const options = {
        maxSizeMB: 0.3,
        maxWidthOrHeight: 500,
        useWebWorker: true,
      };
      const compressed = await imageCompression(file, options);
      const fileName = `perfil_${user.persona_id}.jpg`;

      // Subida a la nube
      await supabase.storage
        .from("People_profile")
        .upload(fileName, compressed, { upsert: true });

      // Axios envía la cookie automáticamente, no requiere headers manuales
      await axios.post("/api/upload-foto", {
        persona_id: String(user.persona_id),
        foto_url: fileName,
      });

      setImgTimestamp(Date.now()); // Refrescar visualmente
      login({ foto_url: fileName });
      setModal({
        show: true,
        type: "success",
        title: t("success", "Listo"),
        message: t("profile_photo_success", "Su foto de perfil se actualizó."),
      });
    } catch {
      setModal({
        show: true,
        type: "error",
        title: t("error", "Error"),
        message: t("profile_error_auth", "No se pudo guardar la foto. Intente de nuevo."),
      });
    } finally {
      setLoading(false);
    }
  };

  // Elige una ilustración institucional como avatar
  const handleSelectAvatar = (imagePath) => {
    setModal({
      show: true,
      type: "confirm",
      title: t("profile_avatar_confirm_title", "¿Usar este avatar?"),
      message: t("profile_avatar_confirm_msg", "Se usará como su foto de perfil."),
      onConfirm: async () => {
        setLoading(true);
        setModal({ ...modal, show: false });
        try {
          // Axios envía la cookie automáticamente, no requiere headers manuales
          await axios.post("/api/upload-foto", {
            persona_id: String(user.persona_id),
            foto_url: imagePath,
          });
          login({ foto_url: imagePath });
          setImgTimestamp(Date.now());
          setModal({
            show: true,
            type: "success",
            title: t("success", "Listo"),
            message: t("profile_avatar_success", "Su avatar se actualizó."),
          });
        } catch {
          setModal({
            show: true,
            type: "error",
            title: t("error", "Error"),
            message: t("profile_error_auth", "No se pudo guardar la foto. Intente de nuevo."),
          });
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // Texto del error al guardar, según lo que respondió el backend
  const mensajeDeErrorGuardado = (status, textoServidor) => {
    if (status === 403) {
      return t("profile_error_pass", "La contraseña actual no es correcta.");
    }
    if (status === 503) {
      return t(
        "profile_error_verificacion",
        "No se pudo verificar su contraseña. Intente de nuevo en unos instantes.",
      );
    }
    if (status === 429) {
      return t(
        "profile_error_intentos",
        "Demasiados intentos fallidos. Espere unos minutos antes de volver a probar.",
      );
    }
    if (editingField === "password") {
      if (status === 400) {
        return textoServidor
          ? textoServidor.charAt(0).toUpperCase() + textoServidor.slice(1)
          : t("profile_error_strong_pass", "La contraseña nueva no cumple los requisitos.");
      }
    }
    if (status === 400) {
      if (editingField === "username") {
        return t("profile_error_usuario", {
          defaultValue:
            "El usuario debe tener entre {{min}} y {{max}} caracteres y no puede tener espacios.",
          min: USUARIO_MIN,
          max: USUARIO_MAX,
        });
      }
      if (editingField === "email") {
        return t("profile_error_correo", "El correo no es válido.");
      }
      if (editingField === "contacto") {
        return t(
          "profile_error_contacto",
          "El teléfono no es válido. Elija el país y escriba el número con código de área, por ejemplo 11 2345-6789.",
        );
      }
    }
    return t("profile_error_save", "No se pudo guardar el cambio. Intente de nuevo.");
  };

  // Textos de cada dato editable: los avisos nombran lo que se está cambiando
  const textosCampo = (campo, valor = "") => {
    switch (campo) {
      case "password":
        return {
          etiqueta: t("profile_label_password", "Contraseña"),
          tituloOk: t("profile_ok_title_password", "Contraseña actualizada"),
          mensajeOk: t(
            "profile_ok_msg_password",
            "Su contraseña se cambió correctamente. En sus otros dispositivos tendrá que ingresar de nuevo.",
          ),
          tituloError: t(
            "profile_err_title_password",
            "No se pudo cambiar la contraseña",
          ),
        };
      case "username":
        return {
          etiqueta: t("profile_label_username", "Usuario"),
          tituloOk: t("profile_ok_title_username", "Usuario actualizado"),
          mensajeOk: t("profile_ok_msg_username", {
            defaultValue:
              "Su nuevo usuario es «{{valor}}». Úselo la próxima vez que ingrese.",
            valor,
          }),
          tituloError: t(
            "profile_err_title_username",
            "No se pudo cambiar el usuario",
          ),
        };
      case "email":
        return {
          etiqueta: t("profile_label_email", "Correo electrónico"),
          tituloOk: t("profile_ok_title_email", "Correo actualizado"),
          mensajeOk: t(
            "profile_ok_msg_email",
            "Su correo electrónico se guardó correctamente.",
          ),
          tituloError: t(
            "profile_err_title_email",
            "No se pudo cambiar el correo",
          ),
        };
      case "contacto":
        return {
          etiqueta: t("profile_label_contacto", "Teléfono"),
          tituloOk: t("profile_ok_title_contacto", "Teléfono actualizado"),
          mensajeOk: t(
            "profile_ok_msg_contacto",
            "Su número de teléfono se guardó correctamente.",
          ),
          tituloError: t(
            "profile_err_title_contacto",
            "No se pudo cambiar el teléfono",
          ),
        };
      default:
        return {
          etiqueta: "",
          tituloOk: t("done", "Listo"),
          mensajeOk: t("profile_update_success", "El cambio se guardó correctamente."),
          tituloError: t("error", "Error"),
        };
    }
  };

  // Finaliza el cambio de datos (email, clave, etc) en la base de datos
  const processUpdate = async () => {
    setModal({ ...modal, show: false });
    setLoading(true);
    try {
      // Se envía y se guarda igual que lo deja el backend (usuario y correo en minúsculas)
      let cleanValue = formValues.newValue;
      if (editingField === "contacto") {
        // Se guarda igual que en la ficha: "+54 11 2345-6789"
        cleanValue = armarContacto(
          formValues.contactoPais,
          formValues.contactoNumero,
        );
      }
      if (editingField === "username" || editingField === "email") {
        cleanValue = cleanValue.trim().toLowerCase();
      }
      if (editingField === "password") {
        await axios.post("/api/reset-password", {
          current_password: formValues.currentPass,
          new_password: formValues.newValue,
        });
      } else {
        await axios.post("/api/update-profile", {
          campo: editingField,
          valor: cleanValue,
          current_password: formValues.currentPass,
        });
      }
      // La contraseña nunca se guarda en el estado del usuario
      if (editingField !== "password") {
        login({ ...user, [editingField]: cleanValue });
      }
      const textos = textosCampo(editingField, cleanValue);
      setModal({
        show: true,
        type: "success",
        title: textos.tituloOk,
        message: textos.mensajeOk,
      });
      setEditingField(null);
      setVerificationStep(0);
    } catch (err) {
      const status = err.response?.status;
      // El backend responde los errores como texto plano
      const textoServidor =
        typeof err.response?.data === "string" ? err.response.data.trim() : "";
      // Usuario ocupado: se avisa dentro del formulario, sin ventana
      if (editingField === "username" && status === 409) {
        setUsernameExists(true);
        return;
      }
      setModal({
        show: true,
        type: "error",
        title: textosCampo(editingField).tituloError,
        message: mensajeDeErrorGuardado(status, textoServidor),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveClick = () => {
    const mostrarError = (message) =>
      setModal({
        show: true,
        type: "error",
        title: textosCampo(editingField).tituloError,
        message,
      });

    // Sin la actual no se envía: cada intento fallido cuenta (5 en 15 minutos)
    if (!formValues.currentPass) {
      mostrarError(
        t("profile_error_current_vacia", "Escriba su contraseña actual."),
      );
      return;
    }
    if (editingField === "password") {
      if (!claveFuerte(formValues.newValue, claveMinima)) {
        mostrarError(
          t("profile_error_clave_min", {
            defaultValue:
              "La contraseña nueva debe tener al menos {{n}} caracteres, una mayúscula, un número y un símbolo.",
            n: claveMinima,
          }),
        );
        return;
      }
      if (formValues.newValue === formValues.currentPass) {
        mostrarError(
          t(
            "profile_error_clave_igual",
            "La contraseña nueva debe ser distinta de la actual.",
          ),
        );
        return;
      }
      if (formValues.newValue !== formValues.confirmPass) {
        mostrarError(t("profile_error_match_pass", "La contraseña nueva y su confirmación no coinciden."));
        return;
      }
    }
    if (editingField === "username") {
      const u = evaluarUsuario(formValues.newValue);
      if (!u.largo || !u.sinEspacios || !u.sinSignos) {
        mostrarError(
          t("profile_error_usuario", {
            defaultValue:
              "El usuario debe tener entre {{min}} y {{max}} caracteres y no puede tener espacios.",
            min: USUARIO_MIN,
            max: USUARIO_MAX,
          }),
        );
        return;
      }
    }
    if (editingField === "contacto") {
      const errorTel = !formValues.contactoNumero.trim()
        ? t("profile_error_contacto_vacio", "Escriba el número de teléfono.")
        : validarTelefono(
            formValues.contactoPais,
            formValues.contactoNumero,
            t,
          );
      if (errorTel) {
        setErrorTelefono(errorTel);
        mostrarError(errorTel);
        return;
      }
    }
    processUpdate();
  };

  // Número de contacto: si se pega uno internacional ("+54 11 ..."), el país
  // se detecta solo y el número queda sin el código.
  const alCambiarNumeroTelefono = (texto) => {
    setErrorTelefono("");
    if (texto.trimStart().startsWith("+")) {
      const { pais, numero } = dividirContacto(texto, formValues.contactoPais);
      setFormValues({
        ...formValues,
        contactoPais: pais,
        contactoNumero: numero,
      });
    } else {
      setFormValues({ ...formValues, contactoNumero: texto });
    }
  };

  const handlePublicarUpdate = async () => {
    setModal({ ...modal, show: false });
    setLoading(true);
    try {
      await axios.post("/api/broadcast-seguridad", {
        titulo: formValues.adminNote,
        descripcion_larga: formValues.descripcionLarga,
      });
      setModal({
        show: true,
        type: "success",
        title: t("profile_broadcast_success_title", "Novedad publicada"),
        message: t("profile_broadcast_success_msg", "La novedad de seguridad ya se publicó."),
      });
      setFormValues({ ...formValues, adminNote: "", descripcionLarga: "" });
      setShowAdminBroadcast(false);
    } catch {
      setModal({
        show: true,
        type: "error",
        title: t("error", "Error"),
        message: t("profile_error_broadcast", "No se pudo publicar la novedad de seguridad."),
      });
    } finally {
      setLoading(false);
    }
  };

  const triggerConfirmPublicar = () => {
    if (!formValues.adminNote || !formValues.descripcionLarga) {
      setModal({
        show: true,
        type: "error",
        title: t("incomplete", "Faltan datos"),
        message: t("profile_error_incomplete", "Complete el título y la descripción."),
      });
      return;
    }
    setModal({
      show: true,
      type: "confirm",
      title: t("profile_confirm_broadcast_title", "¿Publicar la novedad?"),
      message: t("profile_confirm_broadcast_msg", "Se avisará a todas las personas que estén conectadas."),
      onConfirm: handlePublicarUpdate,
    });
  };

  const cerrarEnTodos = async () => {
    setModal((m) => ({ ...m, show: false }));
    try {
      await logoutTodos();
    } catch {
      setModal({
        show: true,
        type: "error",
        title: t("error", "Error"),
        message: t("profile_sesiones_error", "No se pudieron cerrar las sesiones."),
      });
    }
  };

  // --- BLOQUE 5: DISEÑO Y VISTA (EL HTML) ---

  // Formulario pequeño que aparece al editar
  const renderEditForm = () => {
    const passwordsMatch =
      formValues.newValue === formValues.confirmPass &&
      formValues.confirmPass !== "";
    const reqsClave = evaluarClave(formValues.newValue, claveMinima);
    const reqsUsuario = evaluarUsuario(formValues.newValue);
    return (
      <div className="mt-4 p-6 rounded-2xl border bg-jw-body border-jw-border animate-in slide-in-from-top-4">
        <div className="space-y-4 max-w-md text-start">
          <h3 className="text-sm font-bold text-jw-navy mb-6 uppercase italic tracking-tight">
            {t("profile_edit_modify", "Modificar")} {textosCampo(editingField).etiqueta}
          </h3>
          {editingField === "password" ? (
            <div className="space-y-4">
              <PassInput
                placeholder={t("profile_edit_placeholder_current", "Contraseña actual")}
                show={showCurrent}
                setShow={setShowCurrent}
                value={formValues.currentPass}
                onChange={(val) =>
                  setFormValues({ ...formValues, currentPass: val })
                }
              />
              <div className="space-y-2">
                <PassInput
                  placeholder={t("profile_edit_placeholder_new", "Contraseña nueva")}
                  show={showNew}
                  setShow={setShowNew}
                  value={formValues.newValue}
                  onChange={(val) =>
                    setFormValues({ ...formValues, newValue: val })
                  }
                />
                <p className="text-xs text-jw-texto-suave text-start">
                  {claveMinima > CLAVE_MINIMA_NORMAL
                    ? t("profile_edit_clave_cargo", {
                        defaultValue:
                          "Su cuenta tiene un cargo: la contraseña necesita al menos {{n}} caracteres.",
                        n: claveMinima,
                      })
                    : t(
                        "profile_edit_clave_guia",
                        "Escriba una contraseña que cumpla todo lo siguiente:",
                      )}
                </p>
                <div className={GUIA_CLASE}>
                  <ReqItem
                    met={reqsClave.length}
                    text={t("profile_edit_req_len_n", {
                      defaultValue: "Mínimo {{n}} caracteres",
                      n: claveMinima,
                    })}
                  />
                  <ReqItem
                    met={reqsClave.upper}
                    text={t("profile_edit_req_upper", "Una mayúscula")}
                  />
                  <ReqItem
                    met={reqsClave.number}
                    text={t("profile_edit_req_num", "Un número")}
                  />
                  <ReqItem
                    met={reqsClave.symbol}
                    text={t("profile_edit_req_sym", "Un símbolo (por ejemplo ! ? # $)")}
                  />
                  {!reqsClave.maximo && (
                    <ReqItem
                      met={false}
                      text={t("profile_edit_req_max", {
                        defaultValue: "Máximo {{n}} caracteres",
                        n: CLAVE_MAX_BYTES,
                      })}
                    />
                  )}
                </div>
              </div>
              <PassInput
                placeholder={t("profile_edit_placeholder_confirm", "Repita la contraseña nueva")}
                show={showConfirm}
                setShow={setShowConfirm}
                value={formValues.confirmPass}
                onChange={(val) =>
                  setFormValues({ ...formValues, confirmPass: val })
                }
                isValidMatch={
                  formValues.confirmPass === "" ? null : passwordsMatch
                }
              />
            </div>
          ) : editingField === "username" ? (
            <div className="space-y-4">
              <input
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                spellCheck={false}
                maxLength={USUARIO_MAX}
                aria-invalid={usernameExists}
                className={`w-full p-4 rounded-2xl border-2 transition-all outline-none ${usernameExists ? "border-orange-400 bg-orange-50 text-jw-navy" : "border-jw-blue bg-white text-jw-navy"}`}
                placeholder={t("profile_edit_placeholder_user", "Nuevo usuario")}
                value={formValues.newValue}
                onChange={(e) => {
                  setFormValues({ ...formValues, newValue: e.target.value });
                  setUsernameExists(false);
                }}
              />
              <p className="text-xs text-jw-texto-suave text-start">
                {t(
                  "profile_edit_usuario_guia",
                  "Con este usuario ingresa al sitio. Se guarda en minúsculas.",
                )}
              </p>
              <div className={GUIA_CLASE}>
                <ReqItem
                  met={reqsUsuario.largo}
                  text={t("profile_edit_req_usuario_largo", {
                    defaultValue: "Entre {{min}} y {{max}} caracteres",
                    min: USUARIO_MIN,
                    max: USUARIO_MAX,
                  })}
                />
                <ReqItem
                  met={reqsUsuario.sinEspacios}
                  text={t("profile_edit_req_usuario_espacios", "Sin espacios")}
                />
                <ReqItem
                  met={reqsUsuario.sinSignos}
                  text={t("profile_edit_req_usuario_signos", "Sin los signos < ni >")}
                />
              </div>
              {usernameExists && (
                <Aviso tono="aviso">
                  {t(
                    "profile_edit_usuario_en_uso",
                    "Ese usuario ya está en uso. Pruebe con otro, por ejemplo agregando un número.",
                  )}
                </Aviso>
              )}
            </div>
          ) : editingField === "contacto" ? (
            <CampoTelefono
              id="perfil-telefono"
              label={t("profile_phone_label", "Teléfono")}
              labelPais={t("profile_phone_pais", "País del teléfono")}
              pais={formValues.contactoPais}
              numero={formValues.contactoNumero}
              paises={paises}
              error={errorTelefono}
              onPais={(p) => {
                setErrorTelefono("");
                setFormValues({ ...formValues, contactoPais: p });
              }}
              onNumero={alCambiarNumeroTelefono}
              onBlur={() =>
                setErrorTelefono(
                  validarTelefono(
                    formValues.contactoPais,
                    formValues.contactoNumero,
                    t,
                  ),
                )
              }
              maxLength={30}
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              placeholder={t("profile_phone_ph", "Ej.: 11 2345-6789")}
              ayuda={t(
                "profile_phone_ayuda",
                "Elija el país y escriba el número con código de área. Ej.: 11 2345-6789.",
              )}
            />
          ) : (
            <input
              type={editingField === "email" ? "email" : "text"}
              autoComplete="off"
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              className="w-full p-3 rounded-xl border border-jw-border bg-white outline-none focus:ring-2 focus:ring-jw-blue text-jw-navy"
              value={formValues.newValue}
              onChange={(e) =>
                setFormValues({
                  ...formValues,
                  newValue: e.target.value,
                })
              }
            />
          )}
          {editingField !== "password" && (
            <CampoClave
              id="perfil-clave-actual"
              label={t("profile_edit_placeholder_current", "Contraseña actual")}
              ayuda={t(
                "profile_edit_clave_actual_ayuda",
                "Para proteger su cuenta, confirme que es usted.",
              )}
              autoComplete="new-password"
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              value={formValues.currentPass}
              onChange={(e) =>
                setFormValues({ ...formValues, currentPass: e.target.value })
              }
            />
          )}
          <GrupoBotones className="pt-2">
            <Boton
              variante="suave"
              disabled={loading}
              onClick={() => {
                setEditingField(null);
                setVerificationStep(0);
              }}
            >
              {t("profile_edit_btn_cancel", "Cancelar")}
            </Boton>
            <Boton
              onClick={handleSaveClick}
              disabled={
                loading || (editingField === "username" && usernameExists)
              }
            >
              {t("profile_edit_btn_confirm", "Guardar cambio")}
            </Boton>
          </GrupoBotones>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-transparent min-h-screen py-10 px-4 relative font-sans text-start text-jw-navy transition-colors duration-700">
      {/* BLOQUE SEO: Control de cabeceras para buscadores e IA */}
      <Helmet>
        <html lang={i18n.language} /> {/* CRÍTICO PARA SEO 2026 */}
        <title>{t("profile_title", "Mi perfil")} | Gestión Local Teocrática</title>
        <meta
          name="description"
          content="Panel de administración de cuenta, seguridad digital y perfil institucional."
        />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <Modal
        isOpen={modal.show}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onConfirm={modal.onConfirm}
        onClose={() => setModal({ ...modal, show: false })}
      />

      {/* PANEL DE CONTROL CENTRAL */}
      <div className="max-w-4xl mx-auto space-y-6">
        {/* SECCIÓN 1: ADMINISTRACIÓN - DATOS DE ACCESO */}
        <section className="bg-white rounded-xl shadow-sm border border-jw-border overflow-hidden">
          <div className="p-5 bg-jw-navy text-white border-b-4 border-jw-blue">
            <h2 className="text-lg font-light italic flex items-center gap-3">
              <Shield className="w-9 h-9 text-slate-400" /> {t("profile_title", "Mi perfil")}
            </h2>
          </div>
          <div className="p-8 space-y-6 text-sm">
            <div className="pb-4 border-b border-gray-50 opacity-60">
              <div className="flex items-center gap-4">
                <div className="p-2.5 bg-gray-200 rounded-xl text-gray-700">
                  <Hash size={25} />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-gray-700 uppercase">
                    {t("profile_personal_id", "ID personal")}
                  </p>
                  <p className="text-base text-jw-navy font-mono">
                    #{user?.persona_id}
                  </p>
                </div>
              </div>
            </div>
            <div className="pb-4 border-b border-gray-50 opacity-60">
              <div className="flex items-center gap-4">
                <div className="p-2.5 bg-gray-200 rounded-xl text-gray-700">
                  <UserCircle size={25} />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-gray-700 uppercase">
                    {t("profile_active_user", "Usuario activo")}
                  </p>
                  <p className="text-base text-jw-navy font-medium">
                    @{user?.username}
                  </p>
                </div>
              </div>
            </div>
            <div className="group">
              <EditableRow
                label={t("profile_user_label", "Usuario")}
                value={t("profile_change_alias", "Cambiar usuario")}
                icon={<UserCircle size={25} />}
                onEdit={() => handleEditClick("username")}
              />
              {editingField === "username" &&
                verificationStep === 4 &&
                renderEditForm()}
            </div>
            <div className="group">
              <EditableRow
                label={t("profile_email_label", "Correo electrónico")}
                value={user?.email}
                icon={<Mail size={25} />}
                onEdit={() => handleEditClick("email")}
              />
              {editingField === "email" &&
                verificationStep === 4 &&
                renderEditForm()}
            </div>
            <div className="group">
              <EditableRow
                label={t("profile_phone_label", "Teléfono")}
                value={user?.contacto || t("profile_not_loaded", "Sin teléfono cargado")}
                icon={<Phone size={25} />}
                onEdit={() => handleEditClick("contacto")}
              />
              {editingField === "contacto" &&
                verificationStep === 4 &&
                renderEditForm()}
            </div>
            <div className="group">
              <EditableRow
                label={t("profile_password_label", "Contraseña")}
                value="••••••••••••"
                icon={<Key size={25} />}
                onEdit={() => handleEditClick("password")}
              />
              {editingField === "password" &&
                verificationStep === 4 &&
                renderEditForm()}
            </div>
          </div>
        </section>

        {/* SECCIÓN 2: SEGURIDAD DIGITAL*/}
        <section
          id="seguridad"
          className="bg-white rounded-xl shadow-sm border border-jw-border overflow-hidden scroll-mt-20"
        >
          <div className="p-8 text-start">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 bg-jw-body p-6 rounded-2xl border border-jw-border">
              <div className="text-start flex-1">
                <h3 className="text-jw-navy font-medium flex items-center gap-2 leading-tight text-base sm:text-lg">
                  <FileText className="w-5 h-5 text-jw-blue" />{" "}
                  {t("profile_sec_title", "Guía de seguridad digital")}
                </h3>
                <p className="text-[11px] text-gray-400 mt-1 uppercase tracking-widest font-medium italic">
                  {t("profile_sec_last_review", "Última revisión:")} {seguridadDate}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate("/seguridad-tips")}
                  className="bg-jw-blue text-white px-6 py-2.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all duration-300 hover:scale-105 active:scale-95 shadow-md uppercase"
                >
                  {t("profile_sec_btn_tips", "Ver consejos")} <ArrowRight className="w-4 h-4" />
                </button>
                {user?.es_admin_local && (
                  <button
                    onClick={() => setShowAdminBroadcast(!showAdminBroadcast)}
                    className={`p-2.5 rounded-lg transition-all duration-300 hover:scale-110 active:scale-90 ${showAdminBroadcast ? "bg-amber-100 text-amber-600 rotate-180" : "bg-gray-100 text-gray-400"}`}
                    title={t("profile_sec_admin_broadcast", "Novedad de seguridad")}
                  >
                    <ChevronDown size={20} />
                  </button>
                )}
              </div>
            </div>
            {user?.es_admin_local && showAdminBroadcast && (
              <div className="mt-8 p-8 bg-amber-50 border-2 border-dashed border-amber-200 rounded-[2rem] animate-in slide-in-from-top-4 duration-500 text-start">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-amber-100 rounded-2xl text-amber-600 shadow-inner">
                    <ShieldAlert size={28} />
                  </div>
                  <div>
                    <h3 className="text-amber-900 font-black text-sm uppercase tracking-tighter">
                      {t("profile_sec_admin_broadcast", "Novedad de seguridad")}
                    </h3>
                    <p className="text-[10px] text-amber-600 font-bold uppercase italic tracking-widest leading-none">
                      {t("profile_sec_admin_only", "Solo administradores")}
                    </p>
                  </div>
                </div>
                <div className="space-y-6">
                  <div>
                    <label className="text-[10px] font-black text-amber-700 uppercase ms-2 mb-1 block">
                      {t("profile_sec_admin_label_title", "Título")}
                    </label>
                    <input
                      type="text"
                      className="w-full p-4 rounded-2xl border border-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400 bg-white font-bold"
                      placeholder="..."
                      value={formValues.adminNote}
                      onChange={(e) =>
                        setFormValues({
                          ...formValues,
                          adminNote: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-amber-700 uppercase ms-2 mb-1 block">
                      {t("profile_sec_admin_label_html", "Descripción completa")}
                    </label>
                    <textarea
                      className="w-full p-6 rounded-3xl border border-amber-200 text-sm outline-none focus:ring-2 focus:ring-amber-400 bg-white font-light min-h-[250px]"
                      placeholder="..."
                      value={formValues.descripcionLarga}
                      onChange={(e) =>
                        setFormValues({
                          ...formValues,
                          descripcionLarga: e.target.value,
                        })
                      }
                    />
                  </div>
                  <button
                    onClick={triggerConfirmPublicar}
                    disabled={loading}
                    className="w-full bg-amber-600 text-white py-5 rounded-2xl font-black uppercase text-xs shadow-xl hover:bg-amber-700 flex items-center justify-center gap-3 transition-all active:scale-95 shadow-amber-200"
                  >
                    {loading ? (
                      <Loader2 className="animate-spin" size={20} />
                    ) : (
                      <Mail size={20} />
                    )}{" "}
                    {t("profile_sec_admin_btn_publish", "Publicar novedad")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* SECCIÓN 3: GALERÍA DE AVATARES */}
        <section className="bg-white rounded-xl shadow-sm border border-jw-border overflow-hidden text-jw-navy">
          <div className="p-5 bg-jw-navy text-white border-b-3 border-jw-blue flex justify-between items-center">
            <h2 className="text-lg font-normal italic flex items-center gap-3 text-start">
              <UserRoundPlus className="w-9 h-9 text-slate-400" />{" "}
              {t("profile_avatar_title", "Elegir avatar")}
            </h2>
            <button
              onClick={() => setShowGallery(!showGallery)}
              className="p-2 hover:bg-white/10 rounded-full transition-all"
            >
              {showGallery ? (
                <ChevronUp size={24} />
              ) : (
                <ChevronDown size={24} />
              )}
            </button>
          </div>
          <AnimatePresence initial={false}>
            {showGallery && (
              <Motion.div
                initial={false}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="p-6 space-y-1">
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-2 mb-1 mt-4">
                      <span className="text-[12px] sm:text-[19px] tracking-[0.2em] uppercase text-jw-navy/70 font-normal border-b sm:border-b-0 sm:border-s border-jw-navy/10 pb-2 sm:pb-0 sm:ps-6 leading-none text-center">
                        {t("profile_avatar_subtitle", "Elija un estilo")}
                      </span>
                      <div className="flex gap-2 sm:gap-3">
                        <button
                          onClick={() => setAvatarGender("male")}
                          className={`px-4 sm:px-6 py-2 rounded-full text-[12px] sm:text-[15px] tracking-[0.15em] transition-all duration-150 border-2 ${avatarGender === "male" ? "bg-jw-navy border-jw-navy text-white" : "bg-white border-slate-300"}`}
                        >
                          {t("profile_avatar_male", "Masculino")}
                        </button>
                        <button
                          onClick={() => setAvatarGender("female")}
                          className={`px-4 sm:px-6 py-2 rounded-full text-[12px] sm:text-[15px] tracking-[0.15em] transition-all duration-150 border-2 ${avatarGender === "female" ? "bg-jw-navy border-jw-navy text-white" : "bg-white border-slate-300"}`}
                        >
                          {t("profile_avatar_female", "Femenino")}
                        </button>
                      </div>
                    </div>
                  </div>
                  {avatarGender && (
                    <div className="relative group/gallery">
                      <button
                        onClick={() =>
                          scrollRef.current?.scrollBy({
                            left: i18n.dir() === "rtl" ? 320 : -320,
                            behavior: "smooth",
                          })
                        }
                        className="absolute inset-inline-start-0 top-1/2 -translate-y-1/2 z-40 p-3 bg-white shadow-xl rounded-full text-jw-blue hover:bg-jw-blue hover:text-white transition-all -ms-2 border border-gray-100"
                      >
                        <ChevronLeft
                          size={24}
                          className={i18n.dir() === "rtl" ? "rotate-180" : ""}
                        />
                      </button>
                      <button
                        onClick={() =>
                          scrollRef.current?.scrollBy({
                            left: i18n.dir() === "rtl" ? -320 : 320,
                            behavior: "smooth",
                          })
                        }
                        className="absolute inset-inline-end-0 top-1/2 -translate-y-1/2 z-40 p-3 bg-white shadow-xl rounded-full text-jw-blue hover:bg-jw-blue hover:text-white transition-all -me-2 border border-gray-100"
                      >
                        <ChevronRight
                          size={24}
                          className={i18n.dir() === "rtl" ? "rotate-180" : ""}
                        />
                      </button>
                      <div
                        ref={scrollRef}
                        className="flex overflow-x-auto gap-10 py-12 no-scrollbar scroll-smooth px-10"
                      >
                        {Array.from({ length: 15 }).map((_, i) => {
                          const index = i + 1;
                          const folder =
                            avatarGender === "male" ? "hombres" : "mujeres";
                          const imgName =
                            avatarGender === "male"
                              ? `hombre_${index}.webp`
                              : `mujer_${index}.webp`;
                          const fullPath = `/avatars/${folder}/${imgName}`;
                          return (
                            <div
                              key={index}
                              className="flex-shrink-0 flex flex-col items-center gap-4"
                            >
                              <div className="relative group">
                                <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-jw-body border-[6px] border-white shadow-2xl overflow-hidden cursor-pointer flex items-center justify-center">
                                  <Motion.div
                                    className="w-full h-full"
                                    animate={{
                                      rotate: [0, 1, -1, 0],
                                      y: [0, -3, 0],
                                      scale: [1, 1.02, 1],
                                    }}
                                    transition={{
                                      duration: 4,
                                      repeat: Infinity,
                                      ease: "easeInOut",
                                      delay: i * 0.2,
                                    }}
                                  >
                                    <img
                                      src={fullPath}
                                      alt={`Avatar ${index}`}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                      width="160"
                                      height="160"
                                    />
                                  </Motion.div>
                                </div>
                                <button
                                  onClick={() => handleSelectAvatar(fullPath)}
                                  className="absolute inset-0 bg-jw-navy/60 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300"
                                >
                                  <CheckCircle2
                                    className="text-white mb-2"
                                    size={32}
                                  />
                                  <span className="text-white text-[10px] font-black uppercase tracking-widest bg-jw-blue px-4 py-1.5 rounded-full">
                                    {t("profile_avatar_btn_set", "Usar este")}
                                  </span>
                                </button>
                              </div>
                              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest italic">
                                {t("profile_avatar_inst", "Avatar")} {index}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* SECCIÓN 4: SESIONES */}
        <section className="bg-jw-card text-jw-text-main rounded-xl shadow-sm border border-jw-border p-6 text-start">
          <TituloSeccion alinear="inicio">
            {t("profile_sesiones_titulo", "Sesiones")}
          </TituloSeccion>
          <p className="mt-3 text-sm">
            {t(
              "profile_sesiones_ayuda",
              "Si usó un equipo que no es suyo o perdió un dispositivo, cierre la sesión en todos.",
            )}
          </p>
          <Boton
            variante="peligro"
            icono={LogOut}
            className="mt-8"
            corto={t("profile_sesiones_corto", "Cerrar en todos")}
            onClick={() =>
              setModal({
                show: true,
                type: "confirm",
                title: t("profile_sesiones_confirma", "¿Cerrar todas las sesiones?"),
                message: t(
                  "profile_sesiones_confirma_msg",
                  "Tendrá que volver a ingresar, también en este equipo.",
                ),
                onConfirm: cerrarEnTodos,
              })
            }
          >
            {t("profile_sesiones_boton", "Cerrar en todos los dispositivos")}
          </Boton>
        </section>

        {/* SECCIÓN 5: PERFIL PÚBLICO (DATOS DE LA BASE DE DATOS) */}
        <section className="bg-white rounded-xl shadow-sm border border-jw-border overflow-hidden text-jw-navy">
          <div className="p-5 bg-jw-navy text-white border-b-4 border-jw-blue text-start">
            <h2 className="text-lg font-light italic flex items-center gap-3">
              <User className="w-9 h-9 text-slate-400" />{" "}
              {t("profile_pub_title", "Mis datos")}
            </h2>
          </div>
          <div className="p-8 flex flex-col md:flex-row gap-10 items-center md:items-start text-start">
            <div className="relative">
              <div className="w-44 h-44 rounded-full border-4 border-jw-body shadow-xl overflow-hidden bg-jw-body flex items-center justify-center">
                {loading ? (
                  <Loader2 className="w-10 h-10 text-jw-blue animate-spin" />
                ) : user?.foto_url ? (
                  <img
                    key={`${user.foto_url}-${imgTimestamp}`}
                    src={
                      user.foto_url.startsWith("/avatars/")
                        ? `${user.foto_url}?v=${imgTimestamp}`
                        : `${urlBase}${user.foto_url}?v=${imgTimestamp}`
                    }
                    alt="Perfil"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-16 h-16 text-gray-300" />
                )}
              </div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleUpdateImage}
                className="hidden"
                accept="image/*"
              />
              <button
                onClick={() => fileInputRef.current.click()}
                className="absolute bottom-2 inset-inline-end-2 bg-jw-blue text-white p-3 rounded-full shadow-lg transition-all duration-300 hover:scale-110 active:scale-90 shadow-blue-500/50"
              >
                <Camera className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 pt-4 w-full">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                  {t("profile_pub_name", "Nombre")}
                </label>
                <p className="text-2xl font-medium leading-tight">
                  {user?.nombre_completo}
                </p>
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-jw-blue italic">
                  {t("profile_pub_cong", "Congregación")}
                </label>
                <p className="text-lg font-medium text-gray-700 leading-tight mb-4">
                  {user?.congregacion_nombre}{" "}
                  <span className="text-gray-400 font-light">
                    ({user?.numero_congregacion})
                  </span>
                </p>
                <div className="space-y-3 mt-4 border-s-4 border-jw-blue/10 ps-5 text-start">
                  <AddressLine
                    icon={<MapPin />}
                    value={user?.direccion}
                    label={t("profile_pub_label_street", "Calle")}
                  />
                  <AddressLine
                    icon={<Building2 />}
                    value={user?.ciudad}
                    label={t("profile_pub_label_locality", "Localidad")}
                  />
                  <AddressLine
                    icon={<Map />}
                    value={user?.partido}
                    label={t("profile_pub_label_city", "Ciudad")}
                  />
                  <AddressLine
                    icon={<Landmark />}
                    value={user?.provincia}
                    label={t("profile_pub_label_province", "Provincia")}
                  />
                  <AddressLine
                    icon={<Globe2 />}
                    value={user?.pais}
                    label={t("profile_pub_label_country", "País")}
                  />
                  <AddressLine
                    icon={<Globe />}
                    value={user?.region}
                    label={t("profile_pub_label_region", "Región")}
                  />
                </div>
              </div>
              <div className="bg-jw-body p-6 rounded-2xl border flex items-start gap-4">
                <HelpCircle className="w-6 h-6 text-jw-blue mt-1" />
                <div className="text-[13px] text-gray-600 leading-relaxed italic">
                  <p className="font-bold not-italic text-jw-navy mb-1 leading-tight text-sm">
                    {t("profile_pub_help_title", "¿Algún dato no es correcto?")}
                  </p>
                  {t("profile_pub_help_text", "Estos datos los modifican los encargados. Consulte con el")}{" "}
                  <span className="text-jw-blue font-medium not-italic">
                    {t("profile_pub_help_coord", "coordinador")}
                  </span>
                  ,{" "}
                  <span className="text-jw-blue font-medium not-italic">
                    {t("profile_pub_help_sec", "secretario")}
                  </span>{" "}
                  {t("profile_pub_help_or", "o")}{" "}
                  <span className="text-jw-blue font-medium not-italic">
                    {t("profile_pub_help_service", "encargado de servicio")}
                  </span>{" "}
                  {t("profile_pub_help_suffix", "de su congregación.")}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// COMPONENTE MINIMALISTA PARA LAS LÍNEAS DE DIRECCIÓN
function AddressLine({ icon, value, label }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-3 text-slate-800 py-0.5 text-start">
      <span className="text-jw-blue shrink-0 opacity-90">
        {React.cloneElement(icon, { size: 18 })}
      </span>
      <p className="text-sm font-semibold italic leading-tight">
        {value}{" "}
        <span className="text-[10px] text-slate-500 not-italic font-black ms-1 uppercase tracking-tighter">
          ({label})
        </span>
      </p>
    </div>
  );
}

export default ProfilePage;
