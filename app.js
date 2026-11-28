const API_URL =
    "https://cst3144-after-school-backend-m01018927.onrender.com";

const myApp = Vue.createApp({
    data() {
        return {
            sitename: "After School Activities",
            showLessons: true,

            lessons: [],
            cart: [],
            loading: true,
            loadError: "",

            sortBy: "subject",
            sortOrder: "ascending",

            searchText: "",
            searchResultIds: null,
            isSearching: false,
            searchError: "",

            teachers: [],
            selectedTeacherId: "",
            teacherLessonIds: null,
            isLoadingTeachers: false,
            isFilteringTeacher: false,
            teacherError: "",

            customerName: "",
            customerPhone: "",
            orderMessage: "",
            isSubmitting: false,
            isUpdatingAvailability: false,
            submittedOrderId: ""
        };
    },

    created() {
        this.fetchLessons();
        this.fetchTeachers();
    },

    computed: {
        sortedLessons() {
            const attribute = this.sortBy;
            const direction =
                this.sortOrder === "ascending" ? 1 : -1;

            const visibleLessons = this.lessons.filter((lesson) => {
                const matchesSearch =
                    this.searchResultIds === null ||
                    this.searchResultIds.includes(lesson.id);

                const matchesTeacher =
                    this.teacherLessonIds === null ||
                    this.teacherLessonIds.includes(lesson.id);

                return matchesSearch && matchesTeacher;
            });

            return [...visibleLessons].sort(function(a, b) {
                if (typeof a[attribute] === "string") {
                    return a[attribute].localeCompare(
                        b[attribute]
                    ) * direction;
                }

                return (a[attribute] - b[attribute]) * direction;
            });
        },

        cartLessons() {
            const groupedLessons = [];

            this.cart.forEach((lessonId) => {
                const existingItem = groupedLessons.find(function(item) {
                    return item.id === lessonId;
                });

                if (existingItem) {
                    existingItem.quantity++;
                } else {
                    const lesson = this.getLesson(lessonId);

                    if (lesson) {
                        groupedLessons.push({
                            id: lesson.id,
                            subject: lesson.subject,
                            location: lesson.location,
                            price: lesson.price,
                            quantity: 1
                        });
                    }
                }
            });

            return groupedLessons;
        },

        cartTotal() {
            return this.cartLessons.reduce(function(total, lesson) {
                return total + lesson.price * lesson.quantity;
            }, 0);
        },

        validName() {
            return /^[A-Za-z]+(?: [A-Za-z]+)*$/.test(
                this.customerName.trim()
            );
        },

        validPhone() {
            return /^[0-9]+$/.test(this.customerPhone);
        },

        canCheckout() {
            return this.validName &&
                this.validPhone &&
                this.cart.length > 0 &&
                !this.isSubmitting &&
                this.submittedOrderId === "";
        }
    },

    methods: {
        lessonImageUrl(imagePath) {
            return API_URL + imagePath;
        },

        fetchLessons() {
            this.loading = true;
            this.loadError = "";

            return fetch(API_URL + "/lessons")
                .then(function(response) {
                    if (!response.ok) {
                        throw new Error("Could not load lessons.");
                    }

                    return response.json();
                })
                .then((data) => {
                    if (!Array.isArray(data)) {
                        throw new Error(
                            "The API did not return a lesson array."
                        );
                    }

                    this.lessons = data;
                })
                .catch((error) => {
                    this.loadError =
                        "Unable to load lessons. Check the backend connection.";

                    console.error(error);
                })
                .finally(() => {
                    this.loading = false;
                });
        },

        async fetchTeachers() {
            this.isLoadingTeachers = true;
            this.teacherError = "";

            try {
                const response = await fetch(API_URL + "/teachers");

                if (!response.ok) {
                    throw new Error("Unable to load teachers.");
                }

                const teachers = await response.json();

                if (!Array.isArray(teachers)) {
                    throw new Error("Invalid teacher response.");
                }

                this.teachers = teachers;
            } catch (error) {
                this.teacherError = error.message;
                console.error("Teacher loading error:", error);
            } finally {
                this.isLoadingTeachers = false;
            }
        },

        async filterByTeacher() {
            if (this.isFilteringTeacher) {
                return;
            }

            this.teacherError = "";

            if (this.selectedTeacherId === "") {
                this.teacherLessonIds = null;
                return;
            }

            this.isFilteringTeacher = true;
            this.teacherLessonIds = [];

            try {
                const response = await fetch(
                    API_URL + "/teachers/" +
                    encodeURIComponent(this.selectedTeacherId) +
                    "/lessons"
                );

                if (!response.ok) {
                    throw new Error(
                        "Unable to load this teacher's lessons."
                    );
                }

                const lessons = await response.json();

                if (!Array.isArray(lessons)) {
                    throw new Error("Invalid lesson response.");
                }

                this.teacherLessonIds = lessons.map(function(lesson) {
                    return lesson.id;
                });
            } catch (error) {
                this.teacherError = error.message;
                console.error("Teacher filtering error:", error);
            } finally {
                this.isFilteringTeacher = false;
            }
        },

        async searchLessons() {
            if (this.loading || this.isSearching) {
                return;
            }

            this.isSearching = true;
            this.searchError = "";

            const query = this.searchText.trim();

            try {
                const response = await fetch(
                    API_URL + "/lessons?q=" +
                    encodeURIComponent(query)
                );

                if (!response.ok) {
                    throw new Error("Unable to search lessons.");
                }

                const results = await response.json();

                if (!Array.isArray(results)) {
                    throw new Error("Invalid search response.");
                }

                // Preserve all lesson details for the cart.
                this.searchResultIds = query === ""
                    ? null
                    : results.map(function(lesson) {
                        return lesson.id;
                    });
            } catch (error) {
                this.searchError = error.message;
                console.error("Search error:", error);
            } finally {
                this.isSearching = false;
            }
        },

        clearSearch() {
            if (this.isSearching) {
                return;
            }

            this.searchText = "";
            this.searchResultIds = null;
            this.searchError = "";
        },

        addToCart(lesson) {
            if (this.isSubmitting || this.submittedOrderId !== "") {
                return;
            }

            if (lesson.spaces > 0) {
                this.orderMessage = "";
                this.cart.push(lesson.id);
                lesson.spaces--;
            }
        },

        toggleCart() {
            this.showLessons = !this.showLessons;
        },

        getLesson(lessonId) {
            return this.lessons.find(function(lesson) {
                return lesson.id === lessonId;
            });
        },

        removeFromCart(index) {
            if (this.isSubmitting || this.submittedOrderId !== "") {
                return;
            }

            if (index < 0 || index >= this.cart.length) {
                return;
            }

            const lessonId = this.cart[index];
            const lesson = this.getLesson(lessonId);

            if (lesson) {
                lesson.spaces++;
                this.cart.splice(index, 1);
            }
        },

        removeOneSpace(lessonId) {
            const index = this.cart.indexOf(lessonId);

            if (index !== -1) {
                this.removeFromCart(index);
            }
        },

        async completeSavedOrder() {
            if (
                this.submittedOrderId === "" ||
                this.isUpdatingAvailability
            ) {
                return;
            }

            this.isSubmitting = true;
            this.isUpdatingAvailability = true;

            const orderId = this.submittedOrderId;

            try {
                const lessonIds = [...new Set(this.cart)];

                for (const lessonId of lessonIds) {
                    const lesson = this.getLesson(lessonId);

                    if (!lesson) {
                        throw new Error(
                            "Lesson details are missing for ID " + lessonId
                        );
                    }

                    const response = await fetch(
                        API_URL + "/lessons/" + lessonId,
                        {
                            method: "PUT",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                space: lesson.spaces
                            })
                        }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(
                            result.error ||
                            "Unable to update lesson spaces."
                        );
                    }
                }

                this.cart = [];
                this.customerName = "";
                this.customerPhone = "";
                this.submittedOrderId = "";

                this.clearSearch();

                this.orderMessage =
                    "Order completed successfully! Reference: " + orderId;
            } catch (error) {
                this.orderMessage =
                    "Order " + orderId +
                    " was saved, but availability updates are incomplete. " +
                    "Click Retry Availability Update.";

                console.error("Availability update error:", error);
            } finally {
                this.isUpdatingAvailability = false;
                this.isSubmitting = false;
            }
        },

        async checkout() {
            if (!this.canCheckout) {
                return;
            }

            this.isSubmitting = true;
            this.orderMessage = "";

            // The grouped cart already contains each lesson's quantity.
            const items = this.cartLessons.map(function(lesson) {
                return {
                    lessonId: lesson.id,
                    spaces: lesson.quantity
                };
            });

            const order = {
                name: this.customerName.trim(),
                phone: this.customerPhone,
                items: items
            };

            try {
                const response = await fetch(API_URL + "/orders", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(order)
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.error || "Unable to submit order."
                    );
                }

                this.submittedOrderId = result.orderId;

                await this.completeSavedOrder();
            } catch (error) {
                this.orderMessage = error.message;
                console.error("Checkout error:", error);
            } finally {
                this.isSubmitting = false;
            }
        }
    }
});

myApp.mount("#app");