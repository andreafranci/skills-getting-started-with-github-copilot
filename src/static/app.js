document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const activityViews = new Map();

  function createParticipantItem(activity, email) {
    const participantItem = document.createElement("li");
    participantItem.className = "participant-item";

    const participantEmail = document.createElement("span");
    participantEmail.textContent = email;
    participantItem.appendChild(participantEmail);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-participant";
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", `Remove ${email} from ${activity}`);
    removeButton.dataset.activity = activity;
    removeButton.dataset.email = email;
    participantItem.appendChild(removeButton);

    return participantItem;
  }

  function showMessage(message, type) {
    messageDiv.textContent = message;
    messageDiv.className = type;
    messageDiv.classList.remove("hidden");

    setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      // Clear loading message
      activitiesList.innerHTML = "";

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> <span class="availability">${spotsLeft}</span> spots left</p>
        `;

        const participantsLabel = document.createElement("p");
        const participantsHeading = document.createElement("strong");
        participantsHeading.textContent = "Participants:";
        participantsLabel.appendChild(participantsHeading);
        activityCard.appendChild(participantsLabel);

        const participantsList = document.createElement("ul");
        participantsList.className = "participants-list";
        if (details.participants.length === 0) {
          const emptyItem = document.createElement("li");
          emptyItem.className = "participant-empty";
          emptyItem.textContent = "No participants yet";
          participantsList.appendChild(emptyItem);
        } else {
          details.participants.forEach((participant) => {
            participantsList.appendChild(createParticipantItem(name, participant));
          });
        }
        activityCard.appendChild(participantsList);
        activityViews.set(name, {
          details,
          participantsList,
          availability: activityCard.querySelector(".availability"),
        });

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  activitiesList.addEventListener("click", async (event) => {
    const removeButton = event.target.closest(".remove-participant");
    if (!removeButton) {
      return;
    }

    const { activity, email } = removeButton.dataset;
    removeButton.disabled = true;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/participants?email=${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );
      const result = await response.json();

      if (!response.ok) {
        showMessage(result.detail || "An error occurred", "error");
        removeButton.disabled = false;
        return;
      }

      const activityView = activityViews.get(activity);
      if (activityView) {
        const participantIndex = activityView.details.participants.indexOf(email);
        if (participantIndex !== -1) {
          activityView.details.participants.splice(participantIndex, 1);
        }

        removeButton.closest(".participant-item").remove();
        if (activityView.details.participants.length === 0) {
          const emptyItem = document.createElement("li");
          emptyItem.className = "participant-empty";
          emptyItem.textContent = "No participants yet";
          activityView.participantsList.appendChild(emptyItem);
        }
        activityView.availability.textContent =
          activityView.details.max_participants - activityView.details.participants.length;
      }

      showMessage(result.message, "success");
    } catch (error) {
      showMessage("Failed to remove participant. Please try again.", "error");
      removeButton.disabled = false;
      console.error("Error removing participant:", error);
    }
  });

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        const activityView = activityViews.get(activity);
        if (activityView) {
          if (activityView.details.participants.length === 0) {
            activityView.participantsList.replaceChildren();
          }
          activityView.participantsList.appendChild(createParticipantItem(activity, email));
          activityView.details.participants.push(email);
          activityView.availability.textContent =
            activityView.details.max_participants - activityView.details.participants.length;
        }
        showMessage(result.message, "success");
        signupForm.reset();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }

    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  fetchActivities();
});
