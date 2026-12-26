//! Signs a person in with a passkey. The iPad makes the passkey, keeps it in the person's own
//! password manager and asks for Face ID, Touch ID or the passcode. No sign-up and no server.
//!
//! A passkey belongs to a web address. The app may use the one below only if its signature has
//! `webcredentials:<address>` under com.apple.developer.associated-domains, and the address serves
//! `/.well-known/apple-app-site-association` with this app in it. A build without the feature
//! `passkeys` has no sign-in and works as it did before.
//!
//! What the app learns is a random number, made with the passkey. It is the same on every device
//! that has the passkey, so it says who is playing. As nothing is sent anywhere, there is nobody
//! who checks the passkey's signature: it opens profiles on this iPad and protects nothing online.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};

#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
const ADDRESS: &str = "arsenum.com";

#[derive(Debug, PartialEq)]
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
pub enum Problem {
    /// The player closed the sheet, or has no passkey for the game. Apple doesn't say which.
    Cancelled,
    Failed(String),
}

fn failed(why: impl ToString) -> Problem {
    Problem::Failed(why.to_string())
}

pub fn available() -> bool {
    cfg!(all(target_os = "ios", feature = "passkeys")) || stand_in().is_some()
}

/// For trying the screens on a computer: `ORBITAL_PASSKEY=<any word>` stands in for the iPad's sheet.
fn stand_in() -> Option<String> {
    if cfg!(target_os = "ios") { None } else { std::env::var("ORBITAL_PASSKEY").ok() }
}

fn random<const N: usize>() -> Result<[u8; N], Problem> {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).map_err(failed)?;
    Ok(bytes)
}

/// Makes a passkey, which the password manager lists under this name. Returns the person's number.
pub async fn create(name: &str) -> Result<String, Problem> {
    if let Some(id) = stand_in() {
        return Ok(id);
    }
    let id = random::<16>()?;
    apple::ask(apple::Ask::Create { name, id: &id }, &random::<32>()?).await?;
    Ok(URL_SAFE_NO_PAD.encode(id))
}

/// Lets the person choose one of their passkeys for the game. Returns the person's number.
pub async fn sign_in() -> Result<String, Problem> {
    if let Some(id) = stand_in() {
        return Ok(id);
    }
    match apple::ask(apple::Ask::Use, &random::<32>()?).await? {
        id if id.is_empty() => Err(failed("the passkey has no number")),
        id => Ok(URL_SAFE_NO_PAD.encode(id)),
    }
}

#[cfg(target_os = "ios")]
mod apple {
    use super::{failed, Problem, ADDRESS};
    use objc2::{
        class, define_class, msg_send,
        rc::{Allocated, Retained},
        runtime::{AnyObject, Bool, NSObject},
        sel, DefinedClass, MainThreadMarker, MainThreadOnly,
    };
    use objc2_foundation::{NSArray, NSData, NSError, NSString};
    use std::cell::Cell;
    use tokio::sync::oneshot;

    #[link(name = "AuthenticationServices", kind = "framework")]
    extern "C" {}

    pub enum Ask<'a> {
        Create { name: &'a str, id: &'a [u8] },
        Use,
    }

    type Answer = Result<Vec<u8>, Problem>;

    struct State {
        answer: Cell<Option<oneshot::Sender<Answer>>>,
        window: Retained<AnyObject>,
    }

    define_class!(
        // SAFETY: NSObject has no rules for subclasses, and the class has no Drop.
        #[unsafe(super(NSObject))]
        #[thread_kind = MainThreadOnly]
        #[name = "OrbitalPasskeyDelegate"]
        #[ivars = State]
        struct Delegate;

        /// The methods of ASAuthorizationControllerDelegate and its presentation context.
        impl Delegate {
            #[unsafe(method(authorizationController:didCompleteWithAuthorization:))]
            fn completed(&self, _controller: &AnyObject, authorization: &AnyObject) {
                // SAFETY: `credential` is an object; `userID` is asked only of a class that has it.
                let id = unsafe {
                    let credential: Retained<AnyObject> = msg_send![authorization, credential];
                    let has_id: Bool = msg_send![&*credential, respondsToSelector: sel!(userID)];
                    let id: Option<Retained<NSData>> = if has_id.as_bool() { msg_send![&*credential, userID] } else { None };
                    id.map(|id| id.to_vec()).unwrap_or_default()
                };
                self.finish(Ok(id));
            }

            #[unsafe(method(authorizationController:didCompleteWithError:))]
            fn failed(&self, _controller: &AnyObject, error: &NSError) {
                const CANCELED: isize = 1001; // ASAuthorizationErrorCanceled
                self.finish(Err(if error.code() == CANCELED {
                    Problem::Cancelled
                } else {
                    failed(format!("{} {}", error.code(), error.localizedDescription()))
                }));
            }

            #[unsafe(method_id(presentationAnchorForAuthorizationController:))]
            fn anchor(&self, _controller: &AnyObject) -> Retained<AnyObject> {
                self.ivars().window.clone()
            }
        }
    );

    impl Delegate {
        fn finish(&self, answer: Answer) {
            if let Some(send) = self.ivars().answer.take() {
                let _ = send.send(answer);
            }
        }
    }

    /// The app's window, which the sheet opens over.
    fn window() -> Option<Retained<AnyObject>> {
        // SAFETY: called on the main thread; the types match UIKit's declarations.
        unsafe {
            let app: Option<Retained<AnyObject>> = msg_send![class!(UIApplication), sharedApplication];
            let app = app?;
            let key: Option<Retained<AnyObject>> = msg_send![&*app, keyWindow];
            if key.is_some() {
                return key;
            }
            let windows: Retained<AnyObject> = msg_send![&*app, windows];
            msg_send![&*windows, firstObject]
        }
    }

    /// Shows the iPad's passkey sheet. Returns the number in the passkey that was used, or nothing for a new one.
    pub async fn ask(ask: Ask<'_>, challenge: &[u8]) -> Answer {
        let main = MainThreadMarker::new().ok_or_else(|| failed("not on the main thread"))?;
        let window = window().ok_or_else(|| failed("no window"))?;
        let (send, receive) = oneshot::channel();
        let delegate = Delegate::alloc(main).set_ivars(State { answer: Cell::new(Some(send)), window });
        let challenge = NSData::with_bytes(challenge);
        // SAFETY: we are on the main thread, and the types match Apple's declarations. The controller holds its
        // delegate weakly, so both stay in this function until the answer is there.
        let (_controller, _delegate) = unsafe {
            let delegate: Retained<Delegate> = msg_send![super(delegate), init];
            let empty: Allocated<AnyObject> = msg_send![class!(ASAuthorizationPlatformPublicKeyCredentialProvider), alloc];
            let provider: Retained<AnyObject> = msg_send![empty, initWithRelyingPartyIdentifier: &*NSString::from_str(ADDRESS)];
            let request: Retained<AnyObject> = match ask {
                Ask::Create { name, id } => msg_send![
                    &*provider,
                    createCredentialRegistrationRequestWithChallenge: &*challenge,
                    name: &*NSString::from_str(name),
                    userID: &*NSData::with_bytes(id)
                ],
                Ask::Use => msg_send![&*provider, createCredentialAssertionRequestWithChallenge: &*challenge],
            };
            let requests = NSArray::from_retained_slice(&[request]);
            let empty: Allocated<AnyObject> = msg_send![class!(ASAuthorizationController), alloc];
            let controller: Retained<AnyObject> = msg_send![empty, initWithAuthorizationRequests: &*requests];
            let _: () = msg_send![&*controller, setDelegate: &*delegate];
            let _: () = msg_send![&*controller, setPresentationContextProvider: &*delegate];
            let _: () = msg_send![&*controller, performRequests];
            (controller, delegate)
        };
        receive.await.map_err(failed)?
    }
}

#[cfg(not(target_os = "ios"))]
mod apple {
    use super::{failed, Problem};

    #[allow(dead_code)]
    pub enum Ask<'a> {
        Create { name: &'a str, id: &'a [u8] },
        Use,
    }

    pub async fn ask(_ask: Ask<'_>, _challenge: &[u8]) -> Result<Vec<u8>, Problem> {
        Err(failed("passkeys run on the iPad only"))
    }
}
